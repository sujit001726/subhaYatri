// Small helpers shared by the feature routes:
// number and date parsing, notifications, and "who belongs to this booking" checks.

import { query } from '../db.js'

// Returns a positive whole number, or null when the value is not one
export function parsePositiveInt(value) {
  const number = Number(value)
  if (Number.isInteger(number) && number > 0) {
    return number
  }
  return null
}

// Accepts 'YYYY-MM-DD' and returns it, or null when it is not a real date
export function parseIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null
  }
  const date = new Date(value + 'T00:00:00Z')
  if (Number.isNaN(date.getTime())) {
    return null
  }
  if (date.toISOString().slice(0, 10) !== value) {
    return null
  }
  return value
}

// Adds whole days to a 'YYYY-MM-DD' date and returns a new 'YYYY-MM-DD' date
export function addDays(isoDate, dayCount) {
  const date = new Date(isoDate + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + dayCount)
  return date.toISOString().slice(0, 10)
}

// Today's date in Nepal (UTC+5:45), as 'YYYY-MM-DD'
export function todayInNepal() {
  const NEPAL_OFFSET_MINUTES = 5 * 60 + 45
  const nepalTime = new Date(Date.now() + NEPAL_OFFSET_MINUTES * 60 * 1000)
  return nepalTime.toISOString().slice(0, 10)
}

// Saves an in-app notification. `database` can be the pool helper or a transaction client.
export async function createNotification(database, userId, title, body, link) {
  await database.query(
    'INSERT INTO notifications (user_id, title, body, link) VALUES ($1, $2, $3, $4)',
    [userId, title, body || null, link || null]
  )
}

export async function listAdminUserIds() {
  const result = await query("SELECT id FROM users WHERE role = 'admin' AND status = 'active'")
  const ids = []
  for (const row of result.rows) {
    ids.push(row.id)
  }
  return ids
}

// Loads a booking together with the user ids of the people involved in it
export async function loadBookingParties(bookingId) {
  const result = await query(
    `SELECT b.id, b.status, b.traveller_id, b.trek_id,
            b.start_date::text AS start_date, b.end_date::text AS end_date,
            c.user_id AS company_user_id, g.user_id AS guide_user_id,
            t.name AS trek_name, t.slug AS trek_slug
       FROM bookings b
       LEFT JOIN companies c ON c.id = b.company_id
       LEFT JOIN guides g ON g.id = b.guide_id
       LEFT JOIN treks t ON t.id = b.trek_id
      WHERE b.id = $1`,
    [bookingId]
  )
  if (result.rows.length === 0) {
    return null
  }
  return result.rows[0]
}

// True when the user is the traveller, the company owner or the assigned guide
export function isBookingParticipant(booking, userId) {
  if (booking.traveller_id === userId) {
    return true
  }
  if (booking.company_user_id === userId) {
    return true
  }
  if (booking.guide_user_id === userId) {
    return true
  }
  return false
}
