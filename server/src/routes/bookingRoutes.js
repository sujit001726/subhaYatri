// Bookings for treks, packages and hotel stays.
// The server always works out the total from database prices; the advance is 30% of it.
// Status changes follow fixed rules per role, and every change notifies the other side.

import express from 'express'
import { query, withTransaction } from '../db.js'
import { requireLogin, requireRole } from '../middleware/auth.js'
import { notify, companyOwnerId } from '../services/notifications.js'
import { changePaymentStatus } from '../services/payments.js'
import {
  cleanText, toInteger, isPositiveInteger, isValidDate, todayString, addDays, daysBetween, formatDate, sendFieldErrors,
} from '../services/validation.js'

const router = express.Router()

const ADVANCE_RATE = 0.3
const BOOKING_TYPES = ['trek', 'package', 'hotel']
const MAX_TRAVELLERS = 30

// Which status moves each role may make: { role: { fromStatus: [toStatus, ...] } }
const STATUS_RULES = {
  business: {
    requested: ['accepted', 'rejected'],
    paid: ['in_progress'],
    in_progress: ['completed'],
  },
  guide: {
    in_progress: ['completed'],
  },
  traveller: {
    requested: ['cancelled'],
  },
}

const STATUS_TITLES = {
  accepted: 'Booking Accepted',
  rejected: 'Booking Declined',
  in_progress: 'Trip Started',
  completed: 'Trip Completed',
  cancelled: 'Booking Cancelled',
}

// Shared SELECT used by every booking list, so all roles see the same shape
const BOOKING_SELECT = `
  SELECT b.*,
    COALESCE(t.name, p.name, h.name) AS title,
    t.slug AS trek_slug,
    COALESCE(t.image, p.image, h.image) AS image,
    r.name AS room_name,
    c.name AS company_name,
    tu.full_name AS traveller_name, tu.email AS traveller_email, tu.country AS traveller_country,
    gu.full_name AS guide_name,
    (SELECT pay.status FROM payments pay WHERE pay.booking_id = b.id ORDER BY pay.id DESC LIMIT 1) AS payment_status,
    EXISTS (SELECT 1 FROM reviews rv WHERE rv.booking_id = b.id) AS has_review
  FROM bookings b
  JOIN users tu ON tu.id = b.traveller_id
  LEFT JOIN companies c ON c.id = b.company_id
  LEFT JOIN treks t ON t.id = b.trek_id
  LEFT JOIN packages p ON p.id = b.package_id
  LEFT JOIN hotels h ON h.id = b.hotel_id
  LEFT JOIN rooms r ON r.id = b.room_id
  LEFT JOIN guides g ON g.id = b.guide_id
  LEFT JOIN users gu ON gu.id = g.user_id`

function publicBooking(row) {
  return {
    id: row.id,
    type: row.booking_type,
    status: row.status,
    title: row.title,
    trekSlug: row.trek_slug,
    image: row.image,
    trekId: row.trek_id,
    packageId: row.package_id,
    hotelId: row.hotel_id,
    roomId: row.room_id,
    roomName: row.room_name,
    companyId: row.company_id,
    companyName: row.company_name,
    travellerId: row.traveller_id,
    travellerName: row.traveller_name,
    travellerEmail: row.traveller_email,
    travellerCountry: row.traveller_country,
    guideId: row.guide_id,
    guideName: row.guide_name,
    startDate: formatDate(row.start_date),
    endDate: formatDate(row.end_date),
    travellers: row.travellers_count,
    totalPaisa: Number(row.total_paisa),
    advancePaisa: Number(row.advance_paisa),
    paymentStatus: row.payment_status,
    hasReview: row.has_review,
    notes: row.notes,
    createdAt: row.created_at,
  }
}

async function loadBooking(bookingId) {
  const result = await query(BOOKING_SELECT + ' WHERE b.id = $1', [bookingId])
  if (result.rows.length === 0) {
    return null
  }
  return result.rows[0]
}

// Works out what is being booked and its price from the database.
// Returns { errors } or { details: { companyId, trekId, packageId, hotelId, roomId, endDate, totalPaisa } }
async function priceBooking(body, travellers, startDate) {
  if (body.type === 'trek') {
    if (!isPositiveInteger(body.trekId) || !isPositiveInteger(body.companyId)) {
      return { errors: { trekId: 'Choose a trek and a company offer.' } }
    }
    const offer = await query(
      `SELECT ct.price_paisa, ct.group_size_max, t.days
       FROM company_treks ct
       JOIN treks t ON t.id = ct.trek_id
       JOIN company_services cs ON cs.company_id = ct.company_id AND cs.service = 'trekking' AND cs.status = 'approved'
       WHERE ct.trek_id = $1 AND ct.company_id = $2 AND ct.is_active = true`,
      [body.trekId, body.companyId]
    )
    if (offer.rows.length === 0) {
      return { errors: { companyId: 'This company does not offer this trek.' } }
    }
    const row = offer.rows[0]
    if (travellers > row.group_size_max) {
      return { errors: { travellers: 'This company takes at most ' + row.group_size_max + ' people per group.' } }
    }
    return {
      details: {
        companyId: toInteger(body.companyId),
        trekId: toInteger(body.trekId),
        packageId: null,
        hotelId: null,
        roomId: null,
        endDate: addDays(startDate, row.days - 1),
        totalPaisa: Number(row.price_paisa) * travellers,
      },
    }
  }

  if (body.type === 'package') {
    if (!isPositiveInteger(body.packageId)) {
      return { errors: { packageId: 'Choose a package.' } }
    }
    const result = await query("SELECT * FROM packages WHERE id = $1 AND status = 'approved'", [body.packageId])
    if (result.rows.length === 0) {
      return { errors: { packageId: 'This package is not available.' } }
    }
    const travelPackage = result.rows[0]
    return {
      details: {
        companyId: travelPackage.company_id,
        trekId: null,
        packageId: travelPackage.id,
        hotelId: null,
        roomId: null,
        endDate: addDays(startDate, Math.max(travelPackage.days - 1, travelPackage.nights)),
        totalPaisa: Number(travelPackage.price_paisa) * travellers,
      },
    }
  }

  // Hotel stay: nightly room price x nights
  if (!isPositiveInteger(body.hotelId) || !isPositiveInteger(body.roomId)) {
    return { errors: { roomId: 'Choose a hotel and a room.' } }
  }
  if (!isValidDate(body.endDate)) {
    return { errors: { endDate: 'Choose a check-out date.' } }
  }
  const nights = daysBetween(startDate, body.endDate)
  if (nights < 1) {
    return { errors: { endDate: 'Check-out must be at least one night after check-in.' } }
  }
  const roomResult = await query(
    `SELECT r.*, h.company_id FROM rooms r JOIN hotels h ON h.id = r.hotel_id
     WHERE r.id = $1 AND h.id = $2 AND h.status = 'approved' AND r.is_active = true`,
    [body.roomId, body.hotelId]
  )
  if (roomResult.rows.length === 0) {
    return { errors: { roomId: 'This room is not available.' } }
  }
  const room = roomResult.rows[0]
  if (travellers > room.capacity) {
    return { errors: { travellers: 'This room sleeps at most ' + room.capacity + ' guests.' } }
  }
  return {
    details: {
      companyId: room.company_id,
      trekId: null,
      packageId: null,
      hotelId: room.hotel_id,
      roomId: room.id,
      endDate: body.endDate,
      totalPaisa: Number(room.price_per_night_paisa) * nights,
    },
  }
}

router.post('/', requireRole('traveller'), async (request, response) => {
  const body = request.body
  const errors = {}
  if (!BOOKING_TYPES.includes(body.type)) {
    errors.type = 'Choose trek, package or hotel.'
  }
  if (!isValidDate(body.startDate)) {
    errors.startDate = 'Choose a start date.'
  } else if (body.startDate < todayString()) {
    errors.startDate = 'The start date cannot be in the past.'
  }
  const travellers = toInteger(body.travellers)
  if (travellers === null || travellers < 1 || travellers > MAX_TRAVELLERS) {
    errors.travellers = 'Enter between 1 and ' + MAX_TRAVELLERS + ' travellers.'
  }
  if (Object.keys(errors).length > 0) {
    return sendFieldErrors(response, errors)
  }

  const priced = await priceBooking(body, travellers, body.startDate)
  if (priced.errors) {
    return sendFieldErrors(response, priced.errors)
  }
  const details = priced.details
  const advancePaisa = Math.round(details.totalPaisa * ADVANCE_RATE)

  const bookingId = await withTransaction(async (client) => {
    const inserted = await client.query(
      `INSERT INTO bookings (booking_type, traveller_id, company_id, trek_id, package_id, hotel_id, room_id,
         start_date, end_date, travellers_count, total_paisa, advance_paisa, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING id`,
      [body.type, request.user.id, details.companyId, details.trekId, details.packageId, details.hotelId, details.roomId,
        body.startDate, details.endDate, travellers, details.totalPaisa, advancePaisa, cleanText(body.notes) || null]
    )
    const newId = inserted.rows[0].id
    const ownerId = await companyOwnerId(client, details.companyId)
    await notify(client, ownerId, 'New Booking Request', 'Booking #' + newId + ' starts on ' + body.startDate + '.', '/dashboard/bookings')
    return newId
  })

  const booking = await loadBooking(bookingId)
  response.status(201).json({ booking: publicBooking(booking) })
})

router.get('/mine', requireLogin, async (request, response) => {
  const role = request.user.role
  let sql = BOOKING_SELECT
  let params = []

  if (role === 'traveller') {
    sql = sql + ' WHERE b.traveller_id = $1'
    params = [request.user.id]
  } else if (role === 'business') {
    sql = sql + ' WHERE b.company_id = (SELECT id FROM companies WHERE user_id = $1)'
    params = [request.user.id]
  } else if (role === 'guide') {
    sql = sql + ' WHERE b.guide_id = (SELECT id FROM guides WHERE user_id = $1)'
    params = [request.user.id]
  } else {
    return response.status(403).json({ error: 'Admins see bookings through the admin dashboard.' })
  }

  const status = cleanText(request.query.status)
  if (status !== '') {
    params.push(status)
    sql = sql + ' AND b.status = $' + params.length
  }
  sql = sql + ' ORDER BY b.start_date DESC, b.id DESC'

  const result = await query(sql, params)
  const bookings = []
  for (const row of result.rows) {
    bookings.push(publicBooking(row))
  }
  response.json({ bookings })
})

// Who is this user in relation to the booking? Returns the role that applies, or null.
async function relationToBooking(user, booking) {
  if (user.role === 'traveller' && booking.traveller_id === user.id) {
    return 'traveller'
  }
  if (user.role === 'business') {
    const company = await query('SELECT id FROM companies WHERE user_id = $1', [user.id])
    if (company.rows.length > 0 && company.rows[0].id === booking.company_id) {
      return 'business'
    }
  }
  if (user.role === 'guide' && booking.guide_id) {
    const guide = await query('SELECT id FROM guides WHERE user_id = $1', [user.id])
    if (guide.rows.length > 0 && guide.rows[0].id === booking.guide_id) {
      return 'guide'
    }
  }
  return null
}

router.get('/:id', requireLogin, async (request, response) => {
  const booking = await loadBooking(toInteger(request.params.id))
  if (!booking) {
    return response.status(404).json({ error: 'Booking not found.' })
  }
  if (request.user.role !== 'admin') {
    const relation = await relationToBooking(request.user, booking)
    if (!relation) {
      return response.status(403).json({ error: 'You do not have access to this booking.' })
    }
  }
  response.json({ booking: publicBooking(booking) })
})

router.patch('/:id/status', requireLogin, async (request, response) => {
  const bookingId = toInteger(request.params.id)
  const newStatus = cleanText(request.body.status)
  const booking = await loadBooking(bookingId)
  if (!booking) {
    return response.status(404).json({ error: 'Booking not found.' })
  }
  const relation = await relationToBooking(request.user, booking)
  if (!relation) {
    return response.status(403).json({ error: 'You do not have access to this booking.' })
  }

  const rulesForRole = STATUS_RULES[relation]
  const allowedNext = rulesForRole[booking.status] || []
  if (!allowedNext.includes(newStatus)) {
    return response.status(409).json({ error: 'You cannot change this booking from ' + booking.status + ' to ' + (newStatus || 'nothing') + '.' })
  }

  await withTransaction(async (client) => {
    // Lock the row and re-check, in case two people change it at the same moment
    const locked = await client.query('SELECT status FROM bookings WHERE id = $1 FOR UPDATE', [bookingId])
    if (locked.rows[0].status !== booking.status) {
      const error = new Error('This booking was just changed by someone else. Refresh and try again.')
      error.status = 409
      throw error
    }
    await client.query('UPDATE bookings SET status = $1 WHERE id = $2', [newStatus, bookingId])

    // Once the trip is completed, its held payment is ready for the admin to release
    if (newStatus === 'completed') {
      const payments = await client.query("SELECT id FROM payments WHERE booking_id = $1 AND status = 'paid_held'", [bookingId])
      for (const payment of payments.rows) {
        await changePaymentStatus(client, payment.id, 'release_pending', { actorId: request.user.id, note: 'Trip completed' })
      }
    }

    const title = STATUS_TITLES[newStatus]
    const message = 'Booking #' + bookingId + ' (' + booking.title + ') is now ' + newStatus.replace('_', ' ') + '.'
    if (relation !== 'traveller') {
      await notify(client, booking.traveller_id, title, message, '/dashboard/trips')
    }
    if (relation !== 'business') {
      const ownerId = await companyOwnerId(client, booking.company_id)
      await notify(client, ownerId, title, message, '/dashboard/bookings')
    }
  })

  const updated = await loadBooking(bookingId)
  response.json({ booking: publicBooking(updated) })
})

router.patch('/:id/guide', requireRole('business'), async (request, response) => {
  const bookingId = toInteger(request.params.id)
  const guideId = toInteger(request.body.guideId)
  if (guideId === null) {
    return sendFieldErrors(response, { guideId: 'Choose a guide.' })
  }
  const booking = await loadBooking(bookingId)
  if (!booking) {
    return response.status(404).json({ error: 'Booking not found.' })
  }
  const relation = await relationToBooking(request.user, booking)
  if (relation !== 'business') {
    return response.status(403).json({ error: 'You do not have access to this booking.' })
  }
  if (booking.booking_type === 'hotel') {
    return response.status(400).json({ error: 'Hotel stays do not need a guide.' })
  }
  if (['completed', 'cancelled', 'rejected'].includes(booking.status)) {
    return response.status(409).json({ error: 'This booking is closed.' })
  }

  const guideResult = await query(
    'SELECT g.*, u.full_name FROM guides g JOIN users u ON u.id = g.user_id WHERE g.id = $1 AND g.company_id = $2',
    [guideId, booking.company_id]
  )
  if (guideResult.rows.length === 0) {
    return sendFieldErrors(response, { guideId: 'This guide is not on your team.' })
  }
  const guide = guideResult.rows[0]
  if (guide.verification_status !== 'approved') {
    return sendFieldErrors(response, { guideId: 'This guide\'s licence is not approved.' })
  }
  if (guide.licence_expiry && formatDate(guide.licence_expiry) < formatDate(booking.end_date)) {
    return sendFieldErrors(response, { guideId: 'This guide\'s licence expires before the trip ends.' })
  }

  await withTransaction(async (client) => {
    await client.query('UPDATE bookings SET guide_id = $1 WHERE id = $2', [guideId, bookingId])
    await notify(client, guide.user_id, 'New Trip Assigned',
      'You are guiding booking #' + bookingId + ' (' + booking.title + ') from ' + formatDate(booking.start_date) + '.', '/dashboard/trips')
    await notify(client, booking.traveller_id, 'Guide Assigned',
      guide.full_name + ' will guide your trip (booking #' + bookingId + ').', '/dashboard/trips')
  })

  const updated = await loadBooking(bookingId)
  response.json({ booking: publicBooking(updated) })
})

export default router
