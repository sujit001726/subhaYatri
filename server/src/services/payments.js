// Khalti ePayment (KPG-2) and the payment state machine.
// Money is held by the platform: initiated -> paid_held -> release_pending -> released,
// with refund and dispute branches. Only changePaymentStatus() changes a payment's status.
// With no KHALTI_SECRET_KEY the server runs in mock mode so the flow can be demoed offline.

import crypto from 'node:crypto'
import { notify, companyOwnerId } from './notifications.js'

const KHALTI_MIN_AMOUNT_PAISA = 1000
const REQUEST_TIMEOUT_MS = 15000

// Every allowed move of the state machine. Anything else is refused.
const ALLOWED_TRANSITIONS = {
  initiated: ['paid_held', 'expired', 'cancelled'],
  paid_held: ['release_pending', 'released', 'refund_pending', 'disputed'],
  release_pending: ['released', 'disputed'],
  disputed: ['released', 'refund_pending'],
  refund_pending: ['refunded'],
  released: [],
  refunded: [],
  expired: [],
  cancelled: [],
}

export function isMockMode() {
  const key = process.env.KHALTI_SECRET_KEY
  return !key || key.trim() === ''
}

function khaltiBaseUrl() {
  const base = process.env.KHALTI_BASE_URL || 'https://dev.khalti.com/api/v2'
  return base.replace(/\/+$/, '')
}

async function callKhalti(path, body) {
  const response = await fetch(khaltiBaseUrl() + path, {
    method: 'POST',
    headers: {
      Authorization: 'Key ' + process.env.KHALTI_SECRET_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const error = new Error('Khalti returned ' + response.status)
    error.khalti = data
    throw error
  }
  return data
}

// The single place where a payment's status changes.
// Locks the row, checks the move is allowed, saves it and writes the audit event.
// Must run inside a transaction (pass the transaction client).
export async function changePaymentStatus(client, paymentId, toStatus, options = {}) {
  const locked = await client.query('SELECT * FROM payments WHERE id = $1 FOR UPDATE', [paymentId])
  if (locked.rows.length === 0) {
    const error = new Error('Payment not found.')
    error.status = 404
    throw error
  }
  const payment = locked.rows[0]
  const fromStatus = payment.status

  // Asking for the status it already has is harmless (for example a second verify call)
  if (fromStatus === toStatus) {
    return payment
  }

  const allowed = ALLOWED_TRANSITIONS[fromStatus] || []
  if (!allowed.includes(toStatus)) {
    const error = new Error('A payment cannot move from ' + fromStatus + ' to ' + toStatus + '.')
    error.status = 409
    throw error
  }

  let transactionId = payment.khalti_transaction_id
  if (options.transactionId) {
    transactionId = options.transactionId
  }

  const updated = await client.query(
    `UPDATE payments SET status = $1, khalti_transaction_id = $2, updated_at = now()
     WHERE id = $3 RETURNING *`,
    [toStatus, transactionId, paymentId]
  )
  await client.query(
    'INSERT INTO payment_events (payment_id, from_status, to_status, note, actor_id) VALUES ($1, $2, $3, $4, $5)',
    [paymentId, fromStatus, toStatus, options.note || null, options.actorId || null]
  )

  // Side effects on the booking and the people involved
  const bookingResult = await client.query('SELECT * FROM bookings WHERE id = $1', [payment.booking_id])
  const booking = bookingResult.rows[0]
  const amountRupees = Math.round(Number(payment.amount_paisa) / 100).toLocaleString('en-IN')

  if (toStatus === 'paid_held') {
    if (booking.status === 'accepted') {
      await client.query("UPDATE bookings SET status = 'paid' WHERE id = $1", [booking.id])
    }
    await notify(client, booking.traveller_id, 'Advance Payment Received',
      'Rs ' + amountRupees + ' for booking #' + booking.id + ' is held by SubhaYatri until the trip is completed.', '/dashboard/payments')
    const ownerId = await companyOwnerId(client, booking.company_id)
    await notify(client, ownerId, 'Booking Paid',
      'The traveller paid the advance for booking #' + booking.id + '.', '/dashboard/bookings')
  }
  if (toStatus === 'released') {
    const ownerId = await companyOwnerId(client, booking.company_id)
    await notify(client, ownerId, 'Payout Released',
      'The advance for booking #' + booking.id + ' has been released to your account.', '/dashboard/payouts')
  }
  if (toStatus === 'refunded') {
    await notify(client, booking.traveller_id, 'Advance Refunded',
      'Rs ' + amountRupees + ' for booking #' + booking.id + ' has been refunded.', '/dashboard/payments')
  }

  return updated.rows[0]
}

// Creates the payment row and records its first event
async function createPayment(client, bookingId, amountPaisa, pidx, actorId) {
  const inserted = await client.query(
    'INSERT INTO payments (booking_id, pidx, amount_paisa) VALUES ($1, $2, $3) RETURNING *',
    [bookingId, pidx, amountPaisa]
  )
  const payment = inserted.rows[0]
  await client.query(
    "INSERT INTO payment_events (payment_id, from_status, to_status, note, actor_id) VALUES ($1, NULL, 'initiated', $2, $3)",
    [payment.id, 'Payment started', actorId]
  )
  return payment
}

// Starts a payment for a booking's advance. Returns { paymentUrl, pidx }.
export async function initiatePayment(client, booking, traveller) {
  const amountPaisa = Number(booking.advance_paisa)
  if (amountPaisa < KHALTI_MIN_AMOUNT_PAISA) {
    const error = new Error('The advance is below the Khalti minimum of Rs 10.')
    error.status = 400
    throw error
  }
  const clientUrl = process.env.CLIENT_URL

  if (isMockMode()) {
    const pidx = 'MOCK-' + crypto.randomBytes(10).toString('hex')
    await createPayment(client, booking.id, amountPaisa, pidx, traveller.id)
    return { paymentUrl: clientUrl + '/payment/mock?pidx=' + pidx, pidx, mock: true }
  }

  // Save first so the purchase order id is our payment id
  const payment = await createPayment(client, booking.id, amountPaisa, null, traveller.id)
  let khalti
  try {
    khalti = await callKhalti('/epayment/initiate/', {
      return_url: clientUrl + '/payment/result',
      website_url: clientUrl,
      amount: amountPaisa,
      purchase_order_id: 'SY-' + payment.id,
      purchase_order_name: 'SubhaYatri booking #' + booking.id + ' advance',
      customer_info: { name: traveller.full_name, email: traveller.email },
    })
  } catch (error) {
    console.error('Khalti initiate failed:', error.message, error.khalti || '')
    const failure = new Error('Khalti is not responding right now. Please try again in a moment.')
    failure.status = 502
    throw failure
  }
  await client.query('UPDATE payments SET pidx = $1 WHERE id = $2', [khalti.pidx, payment.id])
  return { paymentUrl: khalti.payment_url, pidx: khalti.pidx, mock: false }
}

// Asks Khalti for the real result of a payment and moves the state machine.
// Only 'Completed' with the exact stored amount counts as paid.
export async function verifyPayment(client, payment, actorId) {
  if (isMockMode()) {
    // In mock mode only /payments/mock/complete can mark a payment as paid
    return payment
  }
  if (payment.status !== 'initiated') {
    return payment
  }

  let lookup
  try {
    lookup = await callKhalti('/epayment/lookup/', { pidx: payment.pidx })
  } catch (error) {
    console.error('Khalti lookup failed:', error.message, error.khalti || '')
    const failure = new Error('Could not confirm the payment with Khalti. Please try again shortly.')
    failure.status = 502
    throw failure
  }

  const isPaid = lookup.status === 'Completed' && Number(lookup.total_amount) === Number(payment.amount_paisa)
  if (isPaid) {
    return changePaymentStatus(client, payment.id, 'paid_held', {
      actorId,
      transactionId: lookup.transaction_id,
      note: 'Confirmed by Khalti lookup',
    })
  }
  if (lookup.status === 'Expired') {
    return changePaymentStatus(client, payment.id, 'expired', { actorId, note: 'Khalti reports expired' })
  }
  if (lookup.status === 'User canceled') {
    return changePaymentStatus(client, payment.id, 'cancelled', { actorId, note: 'Cancelled on Khalti' })
  }
  if (lookup.status === 'Completed') {
    console.error('Khalti amount mismatch for payment', payment.id, lookup.total_amount, payment.amount_paisa)
  }
  // Pending, Initiated or a mismatch: leave it as it is
  return payment
}

export function publicPayment(row) {
  return {
    id: row.id,
    bookingId: row.booking_id,
    pidx: row.pidx,
    amountPaisa: Number(row.amount_paisa),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}
