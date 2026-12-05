// SubhaYatri API server.
// Order matters: security headers, body and cookie parsing, session, CSRF, then the routes.

import 'dotenv/config'
import http from 'node:http'
import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import rateLimit from 'express-rate-limit'
import { issueCsrfToken, checkCsrf, readSession } from './middleware/auth.js'
import authRoutes from './routes/authRoutes.js'
import { registerCoreRoutes } from './routes/index.js'
import { setupFeatures } from './features/index.js'

const app = express()
const PORT = process.env.PORT || 4000

app.use(helmet())
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }))
app.use(express.json({ limit: '1mb' }))
app.use(cookieParser())
app.use(readSession)
app.use(issueCsrfToken)
app.use(checkCsrf)

// Slow down password guessing on the sign-in and sign-up routes
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false })

app.get('/api/health', (request, response) => response.json({ ok: true }))
// Only sign-in and sign-up are limited; /auth/me runs on every page load
app.use('/api/auth/login', authLimiter)
app.use('/api/auth/register', authLimiter)
app.use('/api/auth', authRoutes)

// Catalogue, companies, bookings, payments, reviews, admin (server/src/routes)
registerCoreRoutes(app)

// Itinerary, weather, recommendations, licence OCR, chat, tracking and SOS (server/src/features)
const httpServer = http.createServer(app)
setupFeatures(app, httpServer)

// Unknown API route
app.use('/api', (request, response) => response.status(404).json({ error: 'Not found.' }))

// Any error a route did not handle: log it, send a friendly message
app.use((error, request, response, next) => {
  console.error('Unhandled error:', error)
  response.status(500).json({ error: 'Something went wrong. Please try again.' })
})

httpServer.listen(PORT, () => {
  console.log('API running on http://localhost:' + PORT)
})
