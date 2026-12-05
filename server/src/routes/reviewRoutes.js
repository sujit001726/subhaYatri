// Reviews and Trust Score.
// A traveller can review only their own completed booking, once. Hotel stays review the hotel;
// treks and packages review the company. The Trust Score endpoint is public.

import express from 'express'
import { query, withTransaction } from '../db.js'
import { requireRole } from '../middleware/auth.js'
import { notify, companyOwnerId } from '../services/notifications.js'
import { getTrust, TRUST_TARGET_TYPES } from '../services/trust.js'
import { cleanText, toInteger, sendFieldErrors } from '../services/validation.js'

const router = express.Router()

const COMMENT_MAX_LENGTH = 2000

router.post('/reviews', requireRole('traveller'), async (request, response) => {
  const bookingId = toInteger(request.body.bookingId)
  const rating = toInteger(request.body.rating)
  const comment = cleanText(request.body.comment)
  const errors = {}
  if (bookingId === null) {
    errors.bookingId = 'Choose the booking you are reviewing.'
  }
  if (rating === null || rating < 1 || rating > 5) {
    errors.rating = 'Give a rating from 1 to 5.'
  }
  if (comment.length > COMMENT_MAX_LENGTH) {
    errors.comment = 'Keep the review under ' + COMMENT_MAX_LENGTH + ' characters.'
  }
  if (Object.keys(errors).length > 0) {
    return sendFieldErrors(response, errors)
  }

  const bookingResult = await query('SELECT * FROM bookings WHERE id = $1', [bookingId])
  if (bookingResult.rows.length === 0) {
    return response.status(404).json({ error: 'Booking not found.' })
  }
  const booking = bookingResult.rows[0]
  if (booking.traveller_id !== request.user.id) {
    return response.status(403).json({ error: 'You can only review your own trips.' })
  }
  if (booking.status !== 'completed') {
    return response.status(409).json({ error: 'You can review a trip once it is completed.' })
  }

  let targetType = 'company'
  let targetId = booking.company_id
  if (booking.booking_type === 'hotel') {
    targetType = 'hotel'
    targetId = booking.hotel_id
  }

  const review = await withTransaction(async (client) => {
    const inserted = await client.query(
      `INSERT INTO reviews (booking_id, author_id, target_type, target_id, rating, comment)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (booking_id) DO NOTHING
       RETURNING *`,
      [bookingId, request.user.id, targetType, targetId, rating, comment || null]
    )
    if (inserted.rows.length === 0) {
      return null
    }
    const ownerId = await companyOwnerId(client, booking.company_id)
    await notify(client, ownerId, 'New Review', 'A traveller rated booking #' + bookingId + ' ' + rating + ' out of 5.', '/dashboard')
    return inserted.rows[0]
  })

  if (!review) {
    return response.status(409).json({ error: 'You have already reviewed this trip.' })
  }
  response.status(201).json({
    review: {
      id: review.id,
      bookingId: review.booking_id,
      targetType: review.target_type,
      targetId: review.target_id,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.created_at,
    },
  })
})

router.get('/trust/:targetType/:targetId', async (request, response) => {
  const targetType = request.params.targetType
  const targetId = toInteger(request.params.targetId)
  if (!TRUST_TARGET_TYPES.includes(targetType) || targetId === null) {
    return response.status(400).json({ error: 'Use /trust/company/:id, /trust/hotel/:id or /trust/guide/:id.' })
  }
  const trust = await getTrust(targetType, targetId)
  response.json(trust)
})

export default router
