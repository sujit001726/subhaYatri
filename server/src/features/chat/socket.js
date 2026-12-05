// Socket.io server for live chat and admin SOS alerts, at path /socket.io.
// Sign-in uses the same sy_session cookie as the REST API. Each user joins 'user:<id>',
// admins also join 'admin', and a chat is the room 'conversation:<id>' (participants only).

import jwt from 'jsonwebtoken'
import { Server } from 'socket.io'
import { query } from '../../db.js'
import { setSocketServer } from '../realtime.js'
import { parsePositiveInt } from '../shared.js'
import { loadConversationForUser, sendMessage } from './service.js'

const SESSION_COOKIE = 'sy_session'
const RATE_WINDOW_MS = 10 * 1000
const RATE_MAX_MESSAGES = 10
const BLOCKED_STATUSES = ['suspended', 'rejected']

// Turns "a=1; b=2" into { a: '1', b: '2' }
function parseCookieHeader(header) {
  const cookies = {}
  if (!header) {
    return cookies
  }
  for (const part of header.split(';')) {
    const separator = part.indexOf('=')
    if (separator === -1) {
      continue
    }
    const name = part.slice(0, separator).trim()
    const value = part.slice(separator + 1).trim()
    try {
      cookies[name] = decodeURIComponent(value)
    } catch {
      cookies[name] = value
    }
  }
  return cookies
}

// Browsers always send Origin on a WebSocket; refuse other sites so they cannot use the cookie
function isAllowedOrigin(origin) {
  if (!origin) {
    return true
  }
  const allowed = [process.env.CLIENT_URL, 'http://localhost:' + (process.env.PORT || 4000)]
  return allowed.includes(origin)
}

// Calls the client's acknowledgement callback if it sent one
function reply(callback, payload) {
  if (typeof callback === 'function') {
    callback(payload)
  }
}

export function setupChatSocket(httpServer) {
  const io = new Server(httpServer, {
    path: '/socket.io',
    cors: { origin: process.env.CLIENT_URL, credentials: true },
    allowRequest(request, callback) {
      callback(null, isAllowedOrigin(request.headers.origin))
    },
  })
  setSocketServer(io)

  // Check the session cookie before the connection is accepted
  io.use(async (socket, next) => {
    const cookies = parseCookieHeader(socket.handshake.headers.cookie)
    const token = cookies[SESSION_COOKIE]
    if (!token) {
      return next(new Error('Please sign in first.'))
    }
    try {
      const session = jwt.verify(token, process.env.JWT_SECRET)
      const result = await query('SELECT id, role, status FROM users WHERE id = $1', [session.id])
      if (result.rows.length === 0 || BLOCKED_STATUSES.includes(result.rows[0].status)) {
        return next(new Error('Your account cannot use chat.'))
      }
      socket.data.user = { id: result.rows[0].id, role: result.rows[0].role }
      socket.data.sentTimes = []
      next()
    } catch {
      next(new Error('Please sign in again.'))
    }
  })

  io.on('connection', (socket) => {
    const user = socket.data.user
    socket.join('user:' + user.id)
    if (user.role === 'admin') {
      socket.join('admin')
    }

    socket.on('join', async (payload, callback) => {
      try {
        const conversationId = parsePositiveInt(payload && payload.conversationId)
        if (!conversationId) {
          return reply(callback, { error: 'Invalid conversation id.' })
        }
        const conversation = await loadConversationForUser(conversationId, user.id)
        if (!conversation) {
          return reply(callback, { error: 'Conversation not found.' })
        }
        socket.join('conversation:' + conversationId)
        reply(callback, { ok: true })
      } catch (error) {
        console.error('Socket join failed:', error.message)
        reply(callback, { error: 'Could not join the chat.' })
      }
    })

    socket.on('message', async (payload, callback) => {
      try {
        // Rate limit: at most 10 messages in any 10 seconds per connection
        const now = Date.now()
        const recentTimes = []
        for (const time of socket.data.sentTimes) {
          if (now - time < RATE_WINDOW_MS) {
            recentTimes.push(time)
          }
        }
        if (recentTimes.length >= RATE_MAX_MESSAGES) {
          socket.data.sentTimes = recentTimes
          return reply(callback, { error: 'You are sending messages too quickly. Please wait a moment.' })
        }
        recentTimes.push(now)
        socket.data.sentTimes = recentTimes

        const conversationId = parsePositiveInt(payload && payload.conversationId)
        if (!conversationId) {
          return reply(callback, { error: 'Invalid conversation id.' })
        }
        const conversation = await loadConversationForUser(conversationId, user.id)
        if (!conversation) {
          return reply(callback, { error: 'Conversation not found.' })
        }
        const result = await sendMessage(conversation, user.id, payload.body, payload.language)
        if (result.error) {
          return reply(callback, { error: result.error })
        }
        reply(callback, { ok: true, message: result.message })
      } catch (error) {
        console.error('Socket message failed:', error.message)
        reply(callback, { error: 'The message could not be sent.' })
      }
    })
  })

  return io
}
