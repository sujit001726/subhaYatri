// Admin dashboard API: platform stats, approval queues, users and held payments.
// Every route here is admin only. Approvals and rejections notify the affected user.

import express from 'express'
import { query, withTransaction } from '../db.js'
import { requireRole } from '../middleware/auth.js'
import { notify, companyOwnerId } from '../services/notifications.js'
import { changePaymentStatus, publicPayment } from '../services/payments.js'
import { COMPANY_SERVICES } from '../services/companyAccess.js'
import { cleanText, toInteger, formatDate, sendFieldErrors } from '../services/validation.js'

const router = express.Router()
router.use(requireRole('admin'))

const DECISIONS = ['approved', 'rejected']
const USER_STATUSES = ['active', 'pending', 'suspended', 'rejected']
const USER_ROLES = ['traveller', 'business', 'guide', 'admin']
const PAYMENT_STATUSES = ['initiated', 'paid_held', 'release_pending', 'released', 'refund_pending', 'refunded', 'disputed', 'expired', 'cancelled']
const COMMISSION_RATE = 0.1
const MONTHS_IN_CHART = 6
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// ---------- Stats ----------

router.get('/stats', async (request, response) => {
  const users = await query('SELECT COUNT(*)::int AS total FROM users')
  const companies = await query('SELECT COUNT(*)::int AS total FROM companies')
  const pending = await query(
    `SELECT
       (SELECT COUNT(*) FROM company_services WHERE status = 'pending')
     + (SELECT COUNT(*) FROM guides WHERE verification_status = 'pending')
     + (SELECT COUNT(*) FROM packages WHERE status = 'pending')
     + (SELECT COUNT(*) FROM hotels WHERE status = 'pending') AS total`
  )
  const bookings = await query('SELECT COUNT(*)::int AS total FROM bookings')
  const money = await query(
    `SELECT
       COALESCE(SUM(amount_paisa) FILTER (WHERE status IN ('paid_held', 'release_pending', 'released')), 0) AS collected,
       COALESCE(SUM(amount_paisa) FILTER (WHERE status IN ('paid_held', 'release_pending')), 0) AS held
     FROM payments`
  )
  const commission = await query('SELECT COALESCE(SUM(commission_paisa), 0) AS total FROM payouts')
  const openSos = await query("SELECT COUNT(*)::int AS total FROM sos_alerts WHERE status = 'open'")

  // Bookings created in each of the last six months, including empty months
  const monthly = await query(
    `SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month, COUNT(*)::int AS total
     FROM bookings
     WHERE created_at >= date_trunc('month', now()) - interval '5 months'
     GROUP BY 1`
  )
  const countByMonth = {}
  for (const row of monthly.rows) {
    countByMonth[row.month] = row.total
  }
  const bookingsByMonth = []
  const now = new Date()
  for (let offset = MONTHS_IN_CHART - 1; offset >= 0; offset--) {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1))
    const key = date.toISOString().slice(0, 7)
    let count = 0
    if (countByMonth[key]) {
      count = countByMonth[key]
    }
    bookingsByMonth.push({ month: key, label: MONTH_NAMES[date.getUTCMonth()], count })
  }

  response.json({
    users: users.rows[0].total,
    companies: companies.rows[0].total,
    pendingApprovals: Number(pending.rows[0].total),
    bookings: bookings.rows[0].total,
    revenuePaisa: Number(money.rows[0].collected),
    heldPaisa: Number(money.rows[0].held),
    commissionPaisa: Number(commission.rows[0].total),
    openSos: openSos.rows[0].total,
    bookingsByMonth,
  })
})

// ---------- Approval queues ----------

router.get('/approvals', async (request, response) => {
  const serviceRows = await query(
    `SELECT cs.company_id, cs.service, cs.status, cs.requested_at, c.name, c.registration_no, c.pan_no, c.address,
       u.full_name, u.email, u.phone
     FROM company_services cs
     JOIN companies c ON c.id = cs.company_id
     JOIN users u ON u.id = c.user_id
     WHERE cs.status = 'pending' ORDER BY cs.requested_at`
  )
  const services = []
  for (const row of serviceRows.rows) {
    services.push({
      companyId: row.company_id,
      companyName: row.name,
      service: row.service,
      status: row.status,
      requestedAt: row.requested_at,
      registrationNo: row.registration_no,
      panNo: row.pan_no,
      address: row.address,
      ownerName: row.full_name,
      email: row.email,
      phone: row.phone,
    })
  }

  const guideRows = await query(
    `SELECT g.*, u.full_name, u.email, u.phone, c.name AS company_name
     FROM guides g
     JOIN users u ON u.id = g.user_id
     LEFT JOIN companies c ON c.id = g.company_id
     WHERE g.verification_status = 'pending' ORDER BY g.id`
  )
  const guides = []
  for (const row of guideRows.rows) {
    guides.push({
      id: row.id,
      userId: row.user_id,
      fullName: row.full_name,
      email: row.email,
      phone: row.phone,
      companyName: row.company_name,
      licenceNo: row.licence_no,
      licenceExpiry: formatDate(row.licence_expiry),
      licenceImage: row.licence_image_path,
      ocrText: row.ocr_text,
      languages: row.languages,
      experienceYears: row.experience_years,
      verificationStatus: row.verification_status,
    })
  }

  const packageRows = await query(
    `SELECT p.*, c.name AS company_name FROM packages p JOIN companies c ON c.id = p.company_id
     WHERE p.status = 'pending' ORDER BY p.created_at`
  )
  const packages = []
  for (const row of packageRows.rows) {
    packages.push({
      id: row.id,
      name: row.name,
      type: row.type,
      days: row.days,
      nights: row.nights,
      route: row.route,
      includes: row.includes,
      pricePaisa: Number(row.price_paisa),
      image: row.image,
      companyId: row.company_id,
      companyName: row.company_name,
      createdAt: row.created_at,
    })
  }

  const hotelRows = await query(
    `SELECT h.*, c.name AS company_name,
       (SELECT COUNT(*)::int FROM rooms r WHERE r.hotel_id = h.id) AS room_count
     FROM hotels h JOIN companies c ON c.id = h.company_id
     WHERE h.status = 'pending' ORDER BY h.created_at`
  )
  const hotels = []
  for (const row of hotelRows.rows) {
    hotels.push({
      id: row.id,
      name: row.name,
      type: row.type,
      town: row.town,
      district: row.district,
      altitude: row.altitude_m,
      features: row.features,
      pricePaisa: Number(row.price_per_night_paisa),
      image: row.image,
      description: row.description,
      roomCount: row.room_count,
      companyId: row.company_id,
      companyName: row.company_name,
      createdAt: row.created_at,
    })
  }

  response.json({ services, guides, packages, hotels })
})

router.patch('/services/:companyId/:service', async (request, response) => {
  const companyId = toInteger(request.params.companyId)
  const service = request.params.service
  const status = cleanText(request.body.status)
  const note = cleanText(request.body.note)
  if (!COMPANY_SERVICES.includes(service)) {
    return response.status(400).json({ error: 'Unknown service.' })
  }
  if (!DECISIONS.includes(status)) {
    return sendFieldErrors(response, { status: 'Choose approved or rejected.' })
  }

  const found = await withTransaction(async (client) => {
    const updated = await client.query(
      `UPDATE company_services SET status = $1, note = $2, reviewed_by = $3, reviewed_at = now()
       WHERE company_id = $4 AND service = $5 RETURNING company_id`,
      [status, note || null, request.user.id, companyId, service]
    )
    if (updated.rows.length === 0) {
      return false
    }
    const ownerId = await companyOwnerId(client, companyId)
    // The first approved service also activates a pending business account
    if (status === 'approved') {
      await client.query("UPDATE users SET status = 'active' WHERE id = $1 AND status = 'pending'", [ownerId])
      await notify(client, ownerId, 'Service Approved', 'Your ' + service + ' service is approved. The module is now unlocked.', '/dashboard')
    } else {
      let message = 'Your ' + service + ' service request was not approved.'
      if (note) {
        message = message + ' Reason: ' + note
      }
      await notify(client, ownerId, 'Service Not Approved', message, '/dashboard')
    }
    return true
  })
  if (!found) {
    return response.status(404).json({ error: 'Service request not found.' })
  }
  response.json({ service: { companyId, service, status } })
})

router.patch('/guides/:id', async (request, response) => {
  const guideId = toInteger(request.params.id)
  const status = cleanText(request.body.status)
  const reason = cleanText(request.body.reason)
  if (!DECISIONS.includes(status)) {
    return sendFieldErrors(response, { status: 'Choose approved or rejected.' })
  }
  if (status === 'rejected' && reason === '') {
    return sendFieldErrors(response, { reason: 'Give the guide a reason so they can fix it.' })
  }

  const guide = await withTransaction(async (client) => {
    const updated = await client.query(
      `UPDATE guides SET verification_status = $1, rejection_reason = $2, verified_by = $3, verified_at = now()
       WHERE id = $4 RETURNING *`,
      [status, status === 'rejected' ? reason : null, request.user.id, guideId]
    )
    if (updated.rows.length === 0) {
      return null
    }
    const row = updated.rows[0]
    if (status === 'approved') {
      await client.query("UPDATE users SET status = 'active' WHERE id = $1 AND status = 'pending'", [row.user_id])
      await notify(client, row.user_id, 'Licence Verified', 'Your guide licence is verified. Companies can now assign you to treks.', '/dashboard')
    } else {
      await notify(client, row.user_id, 'Licence Not Verified', 'Your licence was not verified. Reason: ' + reason, '/dashboard')
    }
    return row
  })
  if (!guide) {
    return response.status(404).json({ error: 'Guide not found.' })
  }
  response.json({ guide: { id: guide.id, verificationStatus: guide.verification_status } })
})

// Packages and hotels share the same approve / reject logic
async function decideListing(request, response, table, label) {
  const listingId = toInteger(request.params.id)
  const status = cleanText(request.body.status)
  if (!DECISIONS.includes(status)) {
    return sendFieldErrors(response, { status: 'Choose approved or rejected.' })
  }
  const listing = await withTransaction(async (client) => {
    // table is one of two fixed names passed in below, never user input
    const updated = await client.query(
      `UPDATE ${table} SET status = $1 WHERE id = $2 AND status <> 'archived' RETURNING id, name, company_id, status`,
      [status, listingId]
    )
    if (updated.rows.length === 0) {
      return null
    }
    const row = updated.rows[0]
    const ownerId = await companyOwnerId(client, row.company_id)
    if (status === 'approved') {
      await notify(client, ownerId, label + ' Approved', '"' + row.name + '" is approved and now listed publicly.', '/dashboard')
    } else {
      await notify(client, ownerId, label + ' Not Approved', '"' + row.name + '" was not approved. Edit it and it will be reviewed again.', '/dashboard')
    }
    return row
  })
  if (!listing) {
    return response.status(404).json({ error: label + ' not found.' })
  }
  response.json({ id: listing.id, status: listing.status })
}

router.patch('/packages/:id', async (request, response) => {
  await decideListing(request, response, 'packages', 'Package')
})

router.patch('/hotels/:id', async (request, response) => {
  await decideListing(request, response, 'hotels', 'Property')
})

// ---------- Users ----------

router.get('/users', async (request, response) => {
  const conditions = []
  const params = []
  const role = cleanText(request.query.role)
  if (role !== '') {
    if (!USER_ROLES.includes(role)) {
      return response.status(400).json({ error: 'Unknown role.' })
    }
    params.push(role)
    conditions.push('u.role = $' + params.length)
  }
  const search = cleanText(request.query.q)
  if (search !== '') {
    params.push('%' + search + '%')
    conditions.push('(u.full_name ILIKE $' + params.length + ' OR u.email ILIKE $' + params.length + ' OR c.name ILIKE $' + params.length + ')')
  }

  let sql = `SELECT u.id, u.role, u.full_name, u.email, u.phone, u.country, u.status, u.created_at, c.name AS company_name
             FROM users u LEFT JOIN companies c ON c.user_id = u.id`
  if (conditions.length > 0) {
    sql = sql + ' WHERE ' + conditions.join(' AND ')
  }
  sql = sql + ' ORDER BY u.created_at DESC LIMIT 200'

  const result = await query(sql, params)
  const users = []
  for (const row of result.rows) {
    users.push({
      id: row.id,
      role: row.role,
      fullName: row.full_name,
      email: row.email,
      phone: row.phone,
      country: row.country,
      status: row.status,
      companyName: row.company_name,
      createdAt: row.created_at,
    })
  }
  response.json({ users })
})

router.patch('/users/:id', async (request, response) => {
  const userId = toInteger(request.params.id)
  const status = cleanText(request.body.status)
  if (!USER_STATUSES.includes(status)) {
    return sendFieldErrors(response, { status: 'Choose active, pending, suspended or rejected.' })
  }
  const existing = await query('SELECT id, role FROM users WHERE id = $1', [userId])
  if (existing.rows.length === 0) {
    return response.status(404).json({ error: 'User not found.' })
  }
  if (existing.rows[0].role === 'admin') {
    return response.status(403).json({ error: 'Admin accounts cannot be changed here.' })
  }
  await withTransaction(async (client) => {
    await client.query('UPDATE users SET status = $1 WHERE id = $2', [status, userId])
    await notify(client, userId, 'Account Status Changed', 'Your account is now ' + status + '.', '/dashboard')
  })
  response.json({ user: { id: userId, status } })
})

// ---------- Payments ----------

router.get('/payments', async (request, response) => {
  const params = []
  let where = ''
  const status = cleanText(request.query.status)
  if (status !== '') {
    if (!PAYMENT_STATUSES.includes(status)) {
      return response.status(400).json({ error: 'Unknown payment status.' })
    }
    params.push(status)
    where = 'WHERE p.status = $1'
  }
  const result = await query(
    `SELECT p.*, b.status AS booking_status, b.booking_type, b.start_date, b.end_date,
       COALESCE(t.name, pk.name, h.name) AS title, c.name AS company_name, tu.full_name AS traveller_name,
       po.amount_paisa AS payout_paisa, po.commission_paisa, po.released_at
     FROM payments p
     JOIN bookings b ON b.id = p.booking_id
     JOIN users tu ON tu.id = b.traveller_id
     LEFT JOIN companies c ON c.id = b.company_id
     LEFT JOIN treks t ON t.id = b.trek_id
     LEFT JOIN packages pk ON pk.id = b.package_id
     LEFT JOIN hotels h ON h.id = b.hotel_id
     LEFT JOIN payouts po ON po.payment_id = p.id
     ${where}
     ORDER BY p.updated_at DESC`,
    params
  )
  // Full audit log (payment_events) for the History view, grouped by payment
  const eventsResult = await query(
    `SELECT e.id, e.payment_id, e.from_status, e.to_status, e.note, e.created_at, u.full_name AS actor_name
     FROM payment_events e
     LEFT JOIN users u ON u.id = e.actor_id
     ORDER BY e.created_at ASC, e.id ASC`
  )
  const eventsByPayment = {}
  for (const event of eventsResult.rows) {
    if (!eventsByPayment[event.payment_id]) {
      eventsByPayment[event.payment_id] = []
    }
    eventsByPayment[event.payment_id].push({
      id: event.id,
      fromStatus: event.from_status,
      toStatus: event.to_status,
      note: event.note,
      createdAt: event.created_at,
      actorName: event.actor_name,
    })
  }

  const payments = []
  for (const row of result.rows) {
    const item = publicPayment(row)
    item.events = eventsByPayment[row.id] || []
    item.bookingStatus = row.booking_status
    item.bookingType = row.booking_type
    item.title = row.title
    item.companyName = row.company_name
    item.travellerName = row.traveller_name
    item.startDate = formatDate(row.start_date)
    item.endDate = formatDate(row.end_date)
    item.canRelease = row.booking_status === 'completed' && (row.status === 'paid_held' || row.status === 'release_pending')
    item.payout = null
    if (row.payout_paisa !== null) {
      item.payout = {
        amountPaisa: Number(row.payout_paisa),
        commissionPaisa: Number(row.commission_paisa),
        releasedAt: row.released_at,
      }
    }
    payments.push(item)
  }
  response.json({ payments })
})

router.post('/payments/:id/release', async (request, response) => {
  const paymentId = toInteger(request.params.id)
  const result = await withTransaction(async (client) => {
    const found = await client.query(
      `SELECT p.id, p.amount_paisa, p.status, b.status AS booking_status, b.company_id
       FROM payments p JOIN bookings b ON b.id = p.booking_id WHERE p.id = $1`,
      [paymentId]
    )
    if (found.rows.length === 0) {
      return { status: 404, body: { error: 'Payment not found.' } }
    }
    const payment = found.rows[0]
    if (payment.status === 'released') {
      return { status: 409, body: { error: 'This payment has already been released.' } }
    }
    if (payment.booking_status !== 'completed') {
      return { status: 409, body: { error: 'Payments are released only after the trip is completed.' } }
    }

    // changePaymentStatus locks the row and refuses anything except paid_held / release_pending -> released
    const released = await changePaymentStatus(client, paymentId, 'released', {
      actorId: request.user.id,
      note: 'Released by admin',
    })

    const amount = Number(payment.amount_paisa)
    const commission = Math.round(amount * COMMISSION_RATE)
    const ownerId = await companyOwnerId(client, payment.company_id)
    const payout = await client.query(
      `INSERT INTO payouts (payment_id, payee_user_id, amount_paisa, commission_paisa, reference, released_by, released_at)
       VALUES ($1, $2, $3, $4, $5, $6, now())
       ON CONFLICT (payment_id) DO NOTHING
       RETURNING *`,
      [paymentId, ownerId, amount - commission, commission, 'SY-PAYOUT-' + paymentId, request.user.id]
    )
    let payoutBody = null
    if (payout.rows.length > 0) {
      payoutBody = {
        id: payout.rows[0].id,
        amountPaisa: Number(payout.rows[0].amount_paisa),
        commissionPaisa: Number(payout.rows[0].commission_paisa),
        reference: payout.rows[0].reference,
      }
    }
    return { status: 200, body: { payment: publicPayment(released), payout: payoutBody } }
  })
  response.status(result.status).json(result.body)
})

export default router
