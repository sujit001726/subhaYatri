// Chat logic shared by the REST routes and the Socket.io handlers:
// participant checks, saving a message with its translation, and the message shape sent to clients.

import { query } from '../../db.js'
import { emitToRoom } from '../realtime.js'
import { translateText, languageForCountry, CHAT_LANGUAGES } from './translate.js'

export const MAX_MESSAGE_LENGTH = 2000

// Loads a conversation when the user is one of its two participants, otherwise null
export async function loadConversationForUser(conversationId, userId) {
  const result = await query(
    'SELECT * FROM conversations WHERE id = $1 AND (traveller_id = $2 OR partner_id = $2)',
    [conversationId, userId]
  )
  if (result.rows.length === 0) {
    return null
  }
  return result.rows[0]
}

export function toMessage(row) {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    body: row.body,
    language: row.language,
    translations: row.translations || {},
    createdAt: row.created_at,
  }
}

// Validates, translates, saves and broadcasts one message. Returns { message } or { error }.
export async function sendMessage(conversation, senderId, body, language) {
  if (typeof body !== 'string' || !body.trim()) {
    return { error: 'Write a message first.' }
  }
  const text = body.trim()
  if (text.length > MAX_MESSAGE_LENGTH) {
    return { error: 'Messages can be at most ' + MAX_MESSAGE_LENGTH + ' characters.' }
  }
  let sourceLanguage = null
  if (CHAT_LANGUAGES.includes(language)) {
    sourceLanguage = language
  }

  // Translate into the other person's language (a guess from their country)
  let otherUserId = conversation.traveller_id
  if (senderId === conversation.traveller_id) {
    otherUserId = conversation.partner_id
  }
  const otherUser = await query('SELECT country FROM users WHERE id = $1', [otherUserId])
  const targetLanguage = languageForCountry(otherUser.rows[0] ? otherUser.rows[0].country : '')

  const translations = {}
  const translated = await translateText(text, targetLanguage, sourceLanguage)
  if (translated) {
    translations[targetLanguage] = translated
  }

  const saved = await query(
    `INSERT INTO messages (conversation_id, sender_id, body, language, translations)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [conversation.id, senderId, text, sourceLanguage, JSON.stringify(translations)]
  )
  const message = toMessage(saved.rows[0])

  emitToRoom('conversation:' + conversation.id, 'message', message)
  // A light ping so the other person's inbox can update even if the chat is not open
  emitToRoom('user:' + otherUserId, 'conversation_updated', { conversationId: conversation.id })

  return { message }
}
