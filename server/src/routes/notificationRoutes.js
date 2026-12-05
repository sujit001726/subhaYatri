// The signed-in user's notifications: list them and mark them as read.
// Users only ever see and change their own rows.

import express from 'express'
import { query } from '../db.js'
import { requireLogin } from '../middleware/auth.js'
import { toInteger } from '../services/validation.js'

const router = express.Router()
router.use(requireLogin)

const LIST_LIMIT = 50

router.get('/', async (request, response) => {
  const result = await query(
    'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2',
    [request.user.id, LIST_LIMIT]
  )
  const notifications = []
  let unread = 0
  for (const row of result.rows) {
    if (!row.read_at) {
      unread = unread + 1
    }
    notifications.push({
      id: row.id,
      title: row.title,
      body: row.body,
      link: row.link,
      readAt: row.read_at,
      createdAt: row.created_at,
    })
  }
  response.json({ notifications, unread })
})

router.patch('/read-all', async (request, response) => {
  await query('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL', [request.user.id])
  response.json({ ok: true })
})

router.patch('/:id/read', async (request, response) => {
  const updated = await query(
    'UPDATE notifications SET read_at = COALESCE(read_at, now()) WHERE id = $1 AND user_id = $2 RETURNING id',
    [toInteger(request.params.id), request.user.id]
  )
  if (updated.rows.length === 0) {
    return response.status(404).json({ error: 'Notification not found.' })
  }
  response.json({ ok: true })
})

export default router
