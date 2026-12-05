// Recommendation routes: GET /api/recommendations and POST /api/interactions.
// Signed-in users get hybrid recommendations (engine.js); visitors get the most popular treks.

import express from 'express'
import { query } from '../../db.js'
import { requireLogin } from '../../middleware/auth.js'
import { parsePositiveInt } from '../shared.js'
import { INTERACTION_WEIGHTS, recommendForUser } from './engine.js'

const router = express.Router()

const ALLOWED_KINDS = ['view', 'save']
const VIEW_REPEAT_MINUTES = 30
const RESULT_LIMIT = 6

// Same shape as GET /api/treks
function toTrekCard(trek) {
  return {
    id: trek.id,
    slug: trek.slug,
    name: trek.name,
    region: trek.region,
    days: trek.days,
    maxAltitude: trek.max_altitude_m,
    level: trek.level,
    pricePaisa: Number(trek.base_price_paisa),
    image: trek.image,
    tags: trek.tags,
    requiresGuide: trek.requires_guide,
  }
}

// Reads every interaction plus trek bookings, and keeps the strongest weight per user and trek
async function loadRatings() {
  const result = await query(
    `SELECT user_id, trek_id, kind FROM interactions
     UNION ALL
     SELECT traveller_id AS user_id, trek_id, 'book' AS kind FROM bookings
      WHERE trek_id IS NOT NULL AND status NOT IN ('rejected', 'cancelled')`
  )
  const ratings = new Map()
  const counts = new Map()
  for (const row of result.rows) {
    if (!ratings.has(row.user_id)) {
      ratings.set(row.user_id, new Map())
      counts.set(row.user_id, 0)
    }
    counts.set(row.user_id, counts.get(row.user_id) + 1)
    const userRatings = ratings.get(row.user_id)
    const weight = INTERACTION_WEIGHTS[row.kind]
    const existing = userRatings.get(row.trek_id)
    if (!existing || weight > existing.weight) {
      userRatings.set(row.trek_id, { weight, kind: row.kind })
    }
  }
  return { ratings, counts }
}

function popularity(treks, ratings) {
  const totals = new Map()
  for (const trek of treks) {
    totals.set(trek.id, 0)
  }
  for (const userRatings of ratings.values()) {
    for (const [trekId, rating] of userRatings) {
      if (totals.has(trekId)) {
        totals.set(trekId, totals.get(trekId) + rating.weight)
      }
    }
  }
  let highest = 0
  for (const total of totals.values()) {
    highest = Math.max(highest, total)
  }
  const results = []
  for (const trek of treks) {
    const total = totals.get(trek.id)
    let score = 0
    if (highest > 0) {
      score = Math.round((total / highest) * 1000) / 1000
    }
    let reason = 'A well-known Nepal trek'
    if (total > 0) {
      reason = 'Popular with SubhaYatri travellers'
    }
    results.push({ trekId: trek.id, score, reason })
  }
  results.sort((first, second) => second.score - first.score)
  return results
}

router.get('/recommendations', async (request, response) => {
  const trekResult = await query('SELECT * FROM treks ORDER BY id')
  const treks = trekResult.rows
  if (treks.length === 0) {
    return response.json({ treks: [], mode: 'popular' })
  }

  const { ratings, counts } = await loadRatings()
  const trekById = new Map(treks.map((trek) => [trek.id, trek]))

  let ranked = []
  let mode = 'popular'
  const userRatings = request.user ? ratings.get(request.user.id) : null
  if (userRatings && userRatings.size > 0) {
    mode = 'hybrid'
    ranked = recommendForUser(treks, ratings, userRatings, counts.get(request.user.id))
    // Too few new treks left: fill up with popular ones the user has already seen
    if (ranked.length < 3) {
      for (const item of popularity(treks, ratings)) {
        if (userRatings.has(item.trekId)) {
          ranked.push({ trekId: item.trekId, score: item.score, reason: 'You showed interest in this trek' })
        }
      }
    }
  } else {
    ranked = popularity(treks, ratings)
  }

  const results = []
  for (const item of ranked.slice(0, RESULT_LIMIT)) {
    const card = toTrekCard(trekById.get(item.trekId))
    card.score = item.score
    card.reason = item.reason
    results.push(card)
  }
  response.json({ treks: results, mode })
})

router.post('/interactions', requireLogin, async (request, response) => {
  const body = request.body || {}
  const trekId = parsePositiveInt(body.trekId)
  const fields = {}
  if (!trekId) {
    fields.trekId = 'A valid trek id is required.'
  }
  if (!ALLOWED_KINDS.includes(body.kind)) {
    fields.kind = 'Kind must be view or save.'
  }
  if (Object.keys(fields).length > 0) {
    return response.status(400).json({ error: 'Please check the highlighted fields.', fields })
  }

  const trekResult = await query('SELECT id FROM treks WHERE id = $1', [trekId])
  if (trekResult.rows.length === 0) {
    return response.status(404).json({ error: 'Trek not found.' })
  }

  // Ignore repeated views of the same trek within a short time, so refreshes do not inflate scores
  const recent = await query(
    `SELECT id FROM interactions
      WHERE user_id = $1 AND trek_id = $2 AND kind = $3
        AND created_at > now() - ($4 || ' minutes')::interval`,
    [request.user.id, trekId, body.kind, String(VIEW_REPEAT_MINUTES)]
  )
  if (recent.rows.length > 0) {
    return response.json({ ok: true, recorded: false })
  }

  await query('INSERT INTO interactions (user_id, trek_id, kind) VALUES ($1, $2, $3)', [request.user.id, trekId, body.kind])
  response.status(201).json({ ok: true, recorded: true })
})

export default router
