// Live tracking routes: GPS check-ins (single or a batch synced after being offline),
// the tracking view for people on the booking, and a shareable read-only link for family.

import crypto from 'node:crypto'
import express from 'express'
import { query, withTransaction } from '../../db.js'
import { requireLogin } from '../../middleware/auth.js'
import { parsePositiveInt, loadBookingParties, isBookingParticipant } from '../shared.js'

const router = express.Router()

const MAX_BATCH = 200
const MAX_NOTE_LENGTH = 500
const SHARE_DAYS = 30
const CHECKIN_STATUSES = ['accepted', 'paid', 'in_progress']
const FUTURE_TOLERANCE_MS = 5 * 60 * 1000
const PUBLIC_CHECKIN_LIMIT = 50

// Checks one check-in and returns { value } or { error }
function validateCheckin(item) {
  if (!item || typeof item !== 'object') {
    return { error: 'Each check-in must be an object.' }
  }
  const bookingId = parsePositiveInt(item.bookingId)
  if (!bookingId) {
    return { error: 'A valid bookingId is required.' }
  }
  const latitude = Number(item.latitude)
  const longitude = Number(item.longitude)
  if (item.latitude === null || item.latitude === '' || !Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return { error: 'Latitude must be between -90 and 90.' }
  }
  if (item.longitude === null || item.longitude === '' || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return { error: 'Longitude must be between -180 and 180.' }
  }
  let altitude = null
  if (item.altitude !== undefined && item.altitude !== null && item.altitude !== '') {
    altitude = Math.round(Number(item.altitude))
    if (!Number.isFinite(altitude) || altitude < -500 || altitude > 9000) {
      return { error: 'Altitude must be between -500 and 9,000 m.' }
    }
  }
  let note = null
  if (item.note !== undefined && item.note !== null) {
    if (typeof item.note !== 'string' || item.note.length > MAX_NOTE_LENGTH) {
      return { error: 'A note can be at most ' + MAX_NOTE_LENGTH + ' characters.' }
    }
    note = item.note.trim() || null
  }
  const recordedAt = new Date(item.recordedAt)
  if (!item.recordedAt || Number.isNaN(recordedAt.getTime())) {
    return { error: 'recordedAt must be a date and time.' }
  }
  if (recordedAt.getTime() > Date.now() + FUTURE_TOLERANCE_MS) {
    return { error: 'recordedAt cannot be in the future.' }
  }
  return { value: { bookingId, latitude, longitude, altitude, note, recordedAt: recordedAt.toISOString() } }
}

function toCheckin(row) {
  return {
    id: row.id,
    bookingId: row.booking_id,
    userId: row.user_id,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    altitude: row.altitude_m,
    note: row.note,
    recordedAt: row.recorded_at,
    receivedAt: row.received_at,
  }
}

router.post('/tracking/checkins', requireLogin, async (request, response) => {
  let items = request.body
  if (!Array.isArray(items)) {
    items = [items]
  }
  if (items.length === 0 || items.length > MAX_BATCH) {
    return response.status(400).json({ error: 'Send between 1 and ' + MAX_BATCH + ' check-ins.' })
  }

  const checkins = []
  for (let index = 0; index < items.length; index++) {
    const result = validateCheckin(items[index])
    if (result.error) {
      return response.status(400).json({ error: 'Check-in ' + (index + 1) + ': ' + result.error })
    }
    checkins.push(result.value)
  }

  // Only the traveller or the assigned guide of an active booking can check in
  const bookingIds = []
  for (const checkin of checkins) {
    if (!bookingIds.includes(checkin.bookingId)) {
      bookingIds.push(checkin.bookingId)
    }
  }
  for (const bookingId of bookingIds) {
    const booking = await loadBookingParties(bookingId)
    if (!booking) {
      return response.status(404).json({ error: 'Booking ' + bookingId + ' was not found.' })
    }
    if (booking.traveller_id !== request.user.id && booking.guide_user_id !== request.user.id) {
      return response.status(403).json({ error: 'Only the traveller or the assigned guide can check in.' })
    }
    if (!CHECKIN_STATUSES.includes(booking.status)) {
      return response.status(409).json({ error: 'Check-ins are only open for accepted, paid or ongoing bookings.' })
    }
  }

  const saved = await withTransaction(async (client) => {
    const rows = []
    for (const checkin of checkins) {
      const result = await client.query(
        `INSERT INTO checkins (booking_id, user_id, latitude, longitude, altitude_m, note, recorded_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [checkin.bookingId, request.user.id, checkin.latitude, checkin.longitude, checkin.altitude, checkin.note, checkin.recordedAt]
      )
      rows.push(toCheckin(result.rows[0]))
    }
    return rows
  })

  response.status(201).json({ saved: saved.length, checkins: saved })
})

// Public view for family: no sign-in, no names or contact details
router.get('/tracking/public/:token', async (request, response) => {
  const token = String(request.params.token || '')
  if (!/^[a-f0-9]{64}$/.test(token)) {
    return response.status(404).json({ error: 'This tracking link is not valid.' })
  }
  const linkResult = await query(
    `SELECT l.booking_id, l.expires_at, b.start_date::text AS start_date, b.end_date::text AS end_date, b.status, t.name AS trek_name, t.slug AS trek_slug
       FROM tracking_links l
       JOIN bookings b ON b.id = l.booking_id
       LEFT JOIN treks t ON t.id = b.trek_id
      WHERE l.token = $1 AND l.expires_at > now()`,
    [token]
  )
  if (linkResult.rows.length === 0) {
    return response.status(404).json({ error: 'This tracking link is not valid or has expired.' })
  }
  const link = linkResult.rows[0]

  const checkinResult = await query(
    `SELECT latitude, longitude, altitude_m, note, recorded_at FROM checkins
      WHERE booking_id = $1 ORDER BY recorded_at DESC LIMIT $2`,
    [link.booking_id, PUBLIC_CHECKIN_LIMIT]
  )
  const checkins = []
  for (const row of checkinResult.rows) {
    checkins.push({
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      altitude: row.altitude_m,
      note: row.note,
      recordedAt: row.recorded_at,
    })
  }
  const sosResult = await query("SELECT COUNT(*)::int AS count FROM sos_alerts WHERE booking_id = $1 AND status <> 'resolved'", [link.booking_id])

  response.json({
    trek: { name: link.trek_name, slug: link.trek_slug },
    startDate: link.start_date,
    endDate: link.end_date,
    status: link.status,
    checkins,
    hasOpenSos: sosResult.rows[0].count > 0,
    expiresAt: link.expires_at,
  })
})

router.get('/tracking/:bookingId', requireLogin, async (request, response) => {
  const bookingId = parsePositiveInt(request.params.bookingId)
  if (!bookingId) {
    return response.status(400).json({ error: 'Invalid booking id.' })
  }
  const booking = await loadBookingParties(bookingId)
  if (!booking) {
    return response.status(404).json({ error: 'Booking not found.' })
  }
  if (request.user.role !== 'admin' && !isBookingParticipant(booking, request.user.id)) {
    return response.status(403).json({ error: 'You do not have access to this.' })
  }

  const checkinResult = await query('SELECT * FROM checkins WHERE booking_id = $1 ORDER BY recorded_at DESC LIMIT 500', [bookingId])
  const checkins = []
  for (const row of checkinResult.rows) {
    checkins.push(toCheckin(row))
  }
  const sosResult = await query('SELECT * FROM sos_alerts WHERE booking_id = $1 ORDER BY created_at DESC', [bookingId])
  const sos = []
  for (const row of sosResult.rows) {
    sos.push({
      id: row.id,
      userId: row.user_id,
      latitude: row.latitude === null ? null : Number(row.latitude),
      longitude: row.longitude === null ? null : Number(row.longitude),
      message: row.message,
      status: row.status,
      createdAt: row.created_at,
      resolvedAt: row.resolved_at,
    })
  }
  response.json({
    booking: { id: booking.id, status: booking.status, trekName: booking.trek_name, startDate: booking.start_date, endDate: booking.end_date },
    checkins,
    sos,
  })
})

router.post('/tracking/:bookingId/share', requireLogin, async (request, response) => {
  const bookingId = parsePositiveInt(request.params.bookingId)
  if (!bookingId) {
    return response.status(400).json({ error: 'Invalid booking id.' })
  }
  const booking = await loadBookingParties(bookingId)
  if (!booking) {
    return response.status(404).json({ error: 'Booking not found.' })
  }
  if (booking.traveller_id !== request.user.id && booking.guide_user_id !== request.user.id) {
    return response.status(403).json({ error: 'Only the traveller or the assigned guide can share tracking.' })
  }

  const token = crypto.randomBytes(32).toString('hex')
  const result = await query(
    `INSERT INTO tracking_links (token, booking_id, expires_at)
     VALUES ($1, $2, now() + ($3 || ' days')::interval) RETURNING expires_at`,
    [token, bookingId, String(SHARE_DAYS)]
  )
  response.status(201).json({
    url: process.env.CLIENT_URL + '/track/' + token,
    expiresAt: result.rows[0].expires_at,
  })
})

export default router
