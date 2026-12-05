// Traveller payment routes: start a Khalti payment, verify it, mock completion and payment history.
// The amount always comes from the booking in the database, never from the request.

import express from 'express'
import { query, withTransaction } from '../db.js'
import { requireLogin, requireRole } from '../middleware/auth.js'
import { initiatePayment, verifyPayment, changePaymentStatus, isMockMode, publicPayment } from '../services/payments.js'
import { cleanText, toInteger, sendFieldErrors } from '../services/validation.js'

const router = express.Router()

// Payments that already cover the booking, so a second payment is refused
const SETTLED_STATUSES = ['paid_held', 'release_pending', 'released', 'disputed', 'refund_pending']

router.post('/khalti/initiate', requireRole('traveller'), async (request, response) => {
  const bookingId = toInteger(request.body.bookingId)
  if (bookingId === null) {
    return sendFieldErrors(response, { bookingId: 'Choose a booking to pay for.' })
  }

  const result = await withTransaction(async (client) => {
    const bookingResult = await client.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [bookingId])
    if (bookingResult.rows.length === 0) {
      return { status: 404, body: { error: 'Booking not found.' } }
    }
    const booking = bookingResult.rows[0]
    if (booking.traveller_id !== request.user.id) {
      return { status: 403, body: { error: 'You can only pay for your own bookings.' } }
    }
    if (booking.status !== 'accepted') {
      return { status: 409, body: { error: 'This booking can be paid once the company accepts it.' } }
    }
    const settled = await client.query(
      'SELECT id FROM payments WHERE booking_id = $1 AND status = ANY($2)',
      [bookingId, SETTLED_STATUSES]
    )
    if (settled.rows.length > 0) {
      return { status: 409, body: { error: 'This booking is already paid.' } }
    }
    const userResult = await client.query('SELECT id, full_name, email FROM users WHERE id = $1', [request.user.id])
    const started = await initiatePayment(client, booking, userResult.rows[0])
    return { status: 200, body: { paymentUrl: started.paymentUrl, pidx: started.pidx, mock: started.mock } }
  })

  response.status(result.status).json(result.body)
})

// Loads a payment by pidx and checks it belongs to the signed-in traveller (admins may see any)
async function findPaymentForUser(pidx, user) {
  const result = await query(
    'SELECT p.*, b.traveller_id FROM payments p JOIN bookings b ON b.id = p.booking_id WHERE p.pidx = $1',
    [pidx]
  )
  if (result.rows.length === 0) {
    return { status: 404, error: 'Payment not found.' }
  }
  const payment = result.rows[0]
  if (user.role !== 'admin' && payment.traveller_id !== user.id) {
    return { status: 403, error: 'This payment is not yours.' }
  }
  return { payment }
}

router.get('/khalti/verify', requireLogin, async (request, response) => {
  const pidx = cleanText(request.query.pidx)
  if (pidx === '') {
    return response.status(400).json({ error: 'The payment reference is missing.' })
  }
  const found = await findPaymentForUser(pidx, request.user)
  if (found.error) {
    return response.status(found.status).json({ error: found.error })
  }
  const payment = await withTransaction(async (client) => {
    return verifyPayment(client, found.payment, request.user.id)
  })
  response.json({ payment: publicPayment(payment) })
})

// Only works in mock mode: stands in for Khalti saying "Completed"
router.post('/mock/complete', requireRole('traveller'), async (request, response) => {
  if (!isMockMode()) {
    return response.status(404).json({ error: 'Not found.' })
  }
  const pidx = cleanText(request.body.pidx)
  if (!pidx.startsWith('MOCK-')) {
    return sendFieldErrors(response, { pidx: 'This is not a mock payment reference.' })
  }
  const found = await findPaymentForUser(pidx, request.user)
  if (found.error) {
    return response.status(found.status).json({ error: found.error })
  }
  const payment = await withTransaction(async (client) => {
    return changePaymentStatus(client, found.payment.id, 'paid_held', {
      actorId: request.user.id,
      transactionId: 'MOCK-TXN-' + found.payment.id,
      note: 'Mock Khalti payment completed',
    })
  })
  response.json({ payment: publicPayment(payment) })
})

router.get('/mine', requireLogin, async (request, response) => {
  let sql = `
    SELECT p.*, b.booking_type, b.status AS booking_status, b.start_date,
      COALESCE(t.name, pk.name, h.name) AS title, c.name AS company_name
    FROM payments p
    JOIN bookings b ON b.id = p.booking_id
    LEFT JOIN companies c ON c.id = b.company_id
    LEFT JOIN treks t ON t.id = b.trek_id
    LEFT JOIN packages pk ON pk.id = b.package_id
    LEFT JOIN hotels h ON h.id = b.hotel_id`

  // Travellers see what they paid, companies see what was paid to them
  if (request.user.role === 'traveller') {
    sql = sql + ' WHERE b.traveller_id = $1'
  } else if (request.user.role === 'business') {
    sql = sql + ' WHERE b.company_id = (SELECT id FROM companies WHERE user_id = $1)'
  } else {
    return response.status(403).json({ error: 'Payments are shown to travellers and companies.' })
  }
  sql = sql + ' ORDER BY p.created_at DESC'

  const result = await query(sql, [request.user.id])
  const payments = []
  for (const row of result.rows) {
    const item = publicPayment(row)
    item.bookingType = row.booking_type
    item.bookingStatus = row.booking_status
    item.title = row.title
    item.companyName = row.company_name
    payments.push(item)
  }
  response.json({ payments, mockMode: isMockMode() })
})

export default router
