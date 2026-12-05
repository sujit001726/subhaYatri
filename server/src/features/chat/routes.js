// Chat REST routes: list and start conversations, read and send messages.
// A conversation always has a traveller and a partner (a business or a guide).

import express from 'express'
import rateLimit from 'express-rate-limit'
import { query } from '../../db.js'
import { requireLogin } from '../../middleware/auth.js'
import { parsePositiveInt, loadBookingParties } from '../shared.js'
import { loadConversationForUser, sendMessage, toMessage } from './service.js'

const router = express.Router()

const PARTNER_ROLES = ['business', 'guide']
const MESSAGE_PAGE_SIZE = 100

// Same limit as the socket: 10 messages per 10 seconds for each user
const sendLimiter = rateLimit({
  windowMs: 10 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (request) => 'user-' + request.user.id,
  message: { error: 'You are sending messages too quickly. Please wait a moment.' },
})

router.get('/conversations', requireLogin, async (request, response) => {
  const result = await query(
    `SELECT c.id, c.booking_id, c.created_at, c.traveller_id, c.partner_id,
            other.id AS other_id, other.full_name AS other_name, other.role AS other_role,
            last.body AS last_body, last.sender_id AS last_sender_id, last.created_at AS last_created_at
       FROM conversations c
       JOIN users other ON other.id = CASE WHEN c.traveller_id = $1 THEN c.partner_id ELSE c.traveller_id END
       LEFT JOIN LATERAL (
         SELECT body, sender_id, created_at FROM messages
          WHERE conversation_id = c.id
          ORDER BY created_at DESC LIMIT 1
       ) last ON true
      WHERE c.traveller_id = $1 OR c.partner_id = $1
      ORDER BY COALESCE(last.created_at, c.created_at) DESC`,
    [request.user.id]
  )
  const conversations = []
  for (const row of result.rows) {
    let lastMessage = null
    if (row.last_created_at) {
      lastMessage = { body: row.last_body, senderId: row.last_sender_id, createdAt: row.last_created_at }
    }
    conversations.push({
      id: row.id,
      bookingId: row.booking_id,
      partner: { id: row.other_id, fullName: row.other_name, role: row.other_role },
      lastMessage,
      createdAt: row.created_at,
    })
  }
  response.json({ conversations })
})

router.post('/conversations', requireLogin, async (request, response) => {
  const body = request.body || {}
  const partnerUserId = parsePositiveInt(body.partnerUserId)
  if (!partnerUserId) {
    return response.status(400).json({ error: 'Choose who to message.', fields: { partnerUserId: 'Required.' } })
  }
  if (partnerUserId === request.user.id) {
    return response.status(400).json({ error: 'You cannot message yourself.' })
  }
  let bookingId = null
  if (body.bookingId !== undefined && body.bookingId !== null && body.bookingId !== '') {
    bookingId = parsePositiveInt(body.bookingId)
    if (!bookingId) {
      return response.status(400).json({ error: 'Invalid booking id.', fields: { bookingId: 'Invalid.' } })
    }
  }

  const partnerResult = await query("SELECT id, role, full_name FROM users WHERE id = $1 AND status IN ('active', 'pending')", [partnerUserId])
  if (partnerResult.rows.length === 0) {
    return response.status(404).json({ error: 'That person was not found.' })
  }
  const partner = partnerResult.rows[0]

  // Work out who is the traveller and who is the partner
  let travellerId = null
  let otherId = null
  if (request.user.role === 'traveller' && PARTNER_ROLES.includes(partner.role)) {
    travellerId = request.user.id
    otherId = partner.id
  } else if (PARTNER_ROLES.includes(request.user.role) && partner.role === 'traveller') {
    travellerId = partner.id
    otherId = request.user.id
  } else {
    return response.status(403).json({ error: 'Chats are between a traveller and a company or guide.' })
  }

  // A company or guide may only start a chat about a booking they are part of
  if (request.user.role !== 'traveller' && !bookingId) {
    return response.status(400).json({ error: 'Choose the booking this chat is about.', fields: { bookingId: 'Required.' } })
  }
  if (bookingId) {
    const booking = await loadBookingParties(bookingId)
    if (!booking) {
      return response.status(404).json({ error: 'Booking not found.' })
    }
    const partnerIsOnBooking = booking.company_user_id === otherId || booking.guide_user_id === otherId
    if (booking.traveller_id !== travellerId || !partnerIsOnBooking) {
      return response.status(403).json({ error: 'You can only chat about your own bookings.' })
    }
  }

  // Reuse the existing conversation if there is one
  const existing = await query(
    `SELECT * FROM conversations
      WHERE traveller_id = $1 AND partner_id = $2 AND booking_id IS NOT DISTINCT FROM $3`,
    [travellerId, otherId, bookingId]
  )
  let conversation = existing.rows[0]
  let status = 200
  if (!conversation) {
    const created = await query(
      `INSERT INTO conversations (traveller_id, partner_id, booking_id) VALUES ($1, $2, $3)
       ON CONFLICT (traveller_id, partner_id, booking_id) DO UPDATE SET traveller_id = EXCLUDED.traveller_id
       RETURNING *`,
      [travellerId, otherId, bookingId]
    )
    conversation = created.rows[0]
    status = 201
  }

  response.status(status).json({
    conversation: {
      id: conversation.id,
      bookingId: conversation.booking_id,
      travellerId: conversation.traveller_id,
      partnerId: conversation.partner_id,
      createdAt: conversation.created_at,
    },
  })
})

router.get('/conversations/:id/messages', requireLogin, async (request, response) => {
  const conversationId = parsePositiveInt(request.params.id)
  if (!conversationId) {
    return response.status(400).json({ error: 'Invalid conversation id.' })
  }
  const conversation = await loadConversationForUser(conversationId, request.user.id)
  if (!conversation) {
    return response.status(404).json({ error: 'Conversation not found.' })
  }
  // Newest 100 messages, returned oldest first
  const result = await query(
    `SELECT * FROM (
       SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at DESC, id DESC LIMIT $2
     ) newest ORDER BY created_at ASC, id ASC`,
    [conversationId, MESSAGE_PAGE_SIZE]
  )
  const messages = []
  for (const row of result.rows) {
    messages.push(toMessage(row))
  }
  response.json({ messages })
})

// REST fallback for sending when the socket is not connected
router.post('/conversations/:id/messages', requireLogin, sendLimiter, async (request, response) => {
  const conversationId = parsePositiveInt(request.params.id)
  if (!conversationId) {
    return response.status(400).json({ error: 'Invalid conversation id.' })
  }
  const conversation = await loadConversationForUser(conversationId, request.user.id)
  if (!conversation) {
    return response.status(404).json({ error: 'Conversation not found.' })
  }
  const body = request.body || {}
  const result = await sendMessage(conversation, request.user.id, body.body, body.language)
  if (result.error) {
    return response.status(400).json({ error: result.error, fields: { body: result.error } })
  }
  response.status(201).json({ message: result.message })
})

export default router
