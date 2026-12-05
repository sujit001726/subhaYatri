// SOS routes: a traveller or guide raises an alert; the company and every admin are notified
// and admins see it live on the dashboard. Admins acknowledge and resolve alerts.

import express from 'express'
import { query, pool, withTransaction } from '../../db.js'
import { requireLogin, requireRole } from '../../middleware/auth.js'
import { parsePositiveInt, loadBookingParties, isBookingParticipant, createNotification, listAdminUserIds } from '../shared.js'
import { emitToRoom } from '../realtime.js'

const router = express.Router()

const MAX_MESSAGE_LENGTH = 1000
const ADMIN_STATUSES = ['open', 'acknowledged', 'resolved']

function toAlert(row) {
  return {
    id: row.id,
    bookingId: row.booking_id,
    userId: row.user_id,
    userName: row.user_name || null,
    userPhone: row.user_phone || null,
    trekName: row.trek_name || null,
    latitude: row.latitude === null ? null : Number(row.latitude),
    longitude: row.longitude === null ? null : Number(row.longitude),
    message: row.message,
    status: row.status,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at,
  }
}

router.post('/sos', requireLogin, async (request, response) => {
  const body = request.body || {}

  let bookingId = null
  if (body.bookingId !== undefined && body.bookingId !== null && body.bookingId !== '') {
    bookingId = parsePositiveInt(body.bookingId)
    if (!bookingId) {
      return response.status(400).json({ error: 'Invalid booking id.', fields: { bookingId: 'Invalid.' } })
    }
  }

  // Location is optional, but latitude and longitude must come together
  let latitude = null
  let longitude = null
  const hasLatitude = body.latitude !== undefined && body.latitude !== null && body.latitude !== ''
  const hasLongitude = body.longitude !== undefined && body.longitude !== null && body.longitude !== ''
  if (hasLatitude || hasLongitude) {
    latitude = Number(body.latitude)
    longitude = Number(body.longitude)
    if (!hasLatitude || !hasLongitude || !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return response.status(400).json({ error: 'Send a valid latitude and longitude together.' })
    }
  }

  let message = null
  if (body.message !== undefined && body.message !== null) {
    if (typeof body.message !== 'string' || body.message.length > MAX_MESSAGE_LENGTH) {
      return response.status(400).json({ error: 'The message can be at most ' + MAX_MESSAGE_LENGTH + ' characters.' })
    }
    message = body.message.trim() || null
  }

  let booking = null
  if (bookingId) {
    booking = await loadBookingParties(bookingId)
    if (!booking) {
      return response.status(404).json({ error: 'Booking not found.' })
    }
    if (!isBookingParticipant(booking, request.user.id)) {
      return response.status(403).json({ error: 'You do not have access to this booking.' })
    }
  }

  const userResult = await query('SELECT full_name, phone FROM users WHERE id = $1', [request.user.id])
  const sender = userResult.rows[0]
  const adminIds = await listAdminUserIds()

  const alertRow = await withTransaction(async (client) => {
    const inserted = await client.query(
      `INSERT INTO sos_alerts (booking_id, user_id, latitude, longitude, message)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [bookingId, request.user.id, latitude, longitude, message]
    )
    let title = 'SOS Alert From ' + sender.full_name
    if (booking && booking.trek_name) {
      title = title + ' on ' + booking.trek_name
    }
    const notificationBody = message || 'An emergency alert was raised. Contact the traveller at once.'

    // The company running the booking, then every admin
    const notifyIds = []
    if (booking && booking.company_user_id && booking.company_user_id !== request.user.id) {
      notifyIds.push(booking.company_user_id)
    }
    for (const adminId of adminIds) {
      if (!notifyIds.includes(adminId)) {
        notifyIds.push(adminId)
      }
    }
    for (const userId of notifyIds) {
      await createNotification(client, userId, title, notificationBody, '/dashboard')
    }
    return inserted.rows[0]
  })

  const alert = toAlert({
    ...alertRow,
    user_name: sender.full_name,
    user_phone: sender.phone,
    trek_name: booking ? booking.trek_name : null,
  })
  emitToRoom('admin', 'sos', alert)
  if (booking && booking.company_user_id) {
    emitToRoom('user:' + booking.company_user_id, 'sos', alert)
  }

  response.status(201).json({ alert })
})

router.get('/admin/sos', requireRole('admin'), async (request, response) => {
  let status = null
  if (request.query.status) {
    if (!ADMIN_STATUSES.includes(request.query.status)) {
      return response.status(400).json({ error: 'Status must be open, acknowledged or resolved.' })
    }
    status = request.query.status
  }
  const result = await query(
    `SELECT s.*, u.full_name AS user_name, u.phone AS user_phone, t.name AS trek_name
       FROM sos_alerts s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN bookings b ON b.id = s.booking_id
       LEFT JOIN treks t ON t.id = b.trek_id
      WHERE ($1::text IS NULL OR s.status = $1)
      ORDER BY (s.status = 'resolved'), s.created_at DESC
      LIMIT 200`,
    [status]
  )
  const alerts = []
  for (const row of result.rows) {
    alerts.push(toAlert(row))
  }
  response.json({ alerts })
})

router.patch('/admin/sos/:id', requireRole('admin'), async (request, response) => {
  const alertId = parsePositiveInt(request.params.id)
  if (!alertId) {
    return response.status(400).json({ error: 'Invalid alert id.' })
  }
  const status = request.body ? request.body.status : null
  if (status !== 'acknowledged' && status !== 'resolved') {
    return response.status(400).json({ error: 'Status must be acknowledged or resolved.', fields: { status: 'Invalid.' } })
  }

  const result = await query(
    `UPDATE sos_alerts SET
       status = $2,
       resolved_by = CASE WHEN $2 = 'resolved' THEN $3::int ELSE resolved_by END,
       resolved_at = CASE WHEN $2 = 'resolved' THEN now() ELSE resolved_at END
     WHERE id = $1 RETURNING *`,
    [alertId, status, request.user.id]
  )
  if (result.rows.length === 0) {
    return response.status(404).json({ error: 'Alert not found.' })
  }
  const alertRow = result.rows[0]

  // Tell the person who raised it that help has seen the alert
  let title = 'SOS Acknowledged'
  if (status === 'resolved') {
    title = 'SOS Resolved'
  }
  await createNotification(pool, alertRow.user_id, title, 'The SubhaYatri team is following up.', '/dashboard')

  response.json({ alert: toAlert(alertRow) })
})

export default router
