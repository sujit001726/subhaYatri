// Trust Score (0-100) for companies, hotels and guides.
// score = 60% average rating + 25% completed trips (log scale, capped) + 15% (1 - cancellation rate).
// Only reviews of completed bookings count. A target with no reviews yet shows as 'New'.

import { query } from '../db.js'

export const TRUST_TARGET_TYPES = ['company', 'hotel', 'guide']

const RATING_WEIGHT = 0.6
const TRIPS_WEIGHT = 0.25
const CANCELLATION_WEIGHT = 0.15
// 50 completed trips earns the full trips part of the score
const TRIPS_FOR_FULL_SCORE = 50

// Which bookings column links a booking to each kind of target
const BOOKING_COLUMN = {
  company: 'company_id',
  hotel: 'hotel_id',
  guide: 'guide_id',
}

function scoreLabel(score) {
  if (score === null) {
    return 'New'
  }
  if (score >= 85) {
    return 'Excellent'
  }
  if (score >= 70) {
    return 'Very Good'
  }
  if (score >= 50) {
    return 'Good'
  }
  return 'Fair'
}

export async function getTrust(targetType, targetId) {
  const column = BOOKING_COLUMN[targetType]
  if (!column) {
    throw new Error('Unknown trust target type: ' + targetType)
  }

  // column comes from the fixed map above, never from user input
  const ratingResult = await query(
    `SELECT COUNT(r.id)::int AS review_count, AVG(r.rating)::float AS average_rating
     FROM reviews r
     JOIN bookings b ON b.id = r.booking_id
     WHERE b.${column} = $1 AND b.status = 'completed'`,
    [targetId]
  )
  const bookingResult = await query(
    `SELECT
       COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_trips,
       COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
       COUNT(*) FILTER (WHERE status <> 'requested')::int AS decided
     FROM bookings
     WHERE ${column} = $1`,
    [targetId]
  )

  const reviewCount = ratingResult.rows[0].review_count
  let rating = null
  if (reviewCount > 0) {
    rating = Math.round(ratingResult.rows[0].average_rating * 10) / 10
  }

  const completedTrips = bookingResult.rows[0].completed_trips
  const cancelled = bookingResult.rows[0].cancelled
  const decided = bookingResult.rows[0].decided
  let cancellationRate = 0
  if (decided > 0) {
    cancellationRate = Math.round((cancelled / decided) * 100) / 100
  }

  // No reviews yet means there is nothing fair to score
  let score = null
  if (reviewCount > 0) {
    const ratingPart = (ratingResult.rows[0].average_rating / 5) * 100
    const tripsRatio = Math.min(1, Math.log10(1 + completedTrips) / Math.log10(1 + TRIPS_FOR_FULL_SCORE))
    const tripsPart = tripsRatio * 100
    const cancellationPart = (1 - cancellationRate) * 100
    score = Math.round(RATING_WEIGHT * ratingPart + TRIPS_WEIGHT * tripsPart + CANCELLATION_WEIGHT * cancellationPart)
  }

  return {
    score,
    label: scoreLabel(score),
    rating,
    reviewCount,
    completedTrips,
    cancellationRate,
  }
}
