// Creates in-app notifications (approvals, booking changes, payments).
// Pass a transaction client when the notification belongs to a bigger change,
// so it is only saved if the whole change succeeds.

import { query } from '../db.js'

export async function notify(client, userId, title, body, link) {
  if (!userId) {
    return
  }
  const sql = 'INSERT INTO notifications (user_id, title, body, link) VALUES ($1, $2, $3, $4)'
  const params = [userId, title, body || null, link || null]
  if (client) {
    await client.query(sql, params)
  } else {
    await query(sql, params)
  }
}

// Sends the same notification to every admin account
export async function notifyAdmins(client, title, body, link) {
  const runner = client || { query }
  const admins = await runner.query("SELECT id FROM users WHERE role = 'admin' AND status = 'active'")
  for (const admin of admins.rows) {
    await notify(client, admin.id, title, body, link)
  }
}

// The user account that owns a company (who receives its notifications)
export async function companyOwnerId(client, companyId) {
  const runner = client || { query }
  const result = await runner.query('SELECT user_id FROM companies WHERE id = $1', [companyId])
  if (result.rows.length === 0) {
    return null
  }
  return result.rows[0].user_id
}
