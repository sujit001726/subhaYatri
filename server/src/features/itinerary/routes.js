// Itinerary generator routes: POST /api/itinerary builds a plan, GET /api/itinerary/mine lists saved plans.
// The plan comes from trek_days and trek_permits plus the rules in rules.js. Prices are worked out
// on the server only; money is in paisa (permit fees are also shown in NPR).

import express from 'express'
import { query } from '../../db.js'
import { requireLogin } from '../../middleware/auth.js'
import { parseIsoDate, addDays } from '../shared.js'
import { checkAltitude, addExtraDays, permitFeeForPerson, guideRuleFor } from './rules.js'
import { writeDayDescriptions } from './aiDescriptions.js'

const router = express.Router()

const NATIONALITIES = ['foreign', 'saarc', 'nepali']
const MAX_TRAVELLERS = 20
const MAX_EXTRA_DAYS = 10

router.post('/itinerary', async (request, response) => {
  const body = request.body || {}
  const fields = {}

  const trekSlug = typeof body.trekSlug === 'string' ? body.trekSlug.trim() : ''
  if (!trekSlug) {
    fields.trekSlug = 'Choose a trek.'
  }
  const startDate = parseIsoDate(body.startDate)
  if (!startDate) {
    fields.startDate = 'Enter a start date as YYYY-MM-DD.'
  }
  if (!NATIONALITIES.includes(body.nationality)) {
    fields.nationality = 'Choose foreign, saarc or nepali.'
  }
  const travellers = Number(body.travellers)
  if (!Number.isInteger(travellers) || travellers < 1 || travellers > MAX_TRAVELLERS) {
    fields.travellers = 'Travellers must be a whole number from 1 to ' + MAX_TRAVELLERS + '.'
  }
  let requestedDays = null
  if (body.days !== undefined && body.days !== null && body.days !== '') {
    requestedDays = Number(body.days)
    if (!Number.isInteger(requestedDays) || requestedDays < 1) {
      fields.days = 'Days must be a whole number.'
    }
  }
  if (Object.keys(fields).length > 0) {
    return response.status(400).json({ error: 'Please check the highlighted fields.', fields })
  }

  const trekResult = await query('SELECT * FROM treks WHERE slug = $1', [trekSlug])
  if (trekResult.rows.length === 0) {
    return response.status(404).json({ error: 'Trek not found.' })
  }
  const trek = trekResult.rows[0]

  const daysResult = await query(
    'SELECT day_no, place, sleep_altitude_m, description FROM trek_days WHERE trek_id = $1 ORDER BY day_no',
    [trek.id]
  )
  if (daysResult.rows.length === 0) {
    return response.status(409).json({ error: 'This trek has no day-by-day route yet.' })
  }

  let baseDays = []
  for (const row of daysResult.rows) {
    baseDays.push({
      dayNo: row.day_no,
      place: row.place,
      sleepAltitude: row.sleep_altitude_m,
      description: row.description || '',
    })
  }

  // A longer trip gets rest days where the altitude rules ask for them, then spare days
  let extraDays = 0
  if (requestedDays !== null) {
    if (requestedDays < baseDays.length) {
      return response.status(400).json({
        error: 'This trek needs at least ' + baseDays.length + ' days.',
        fields: { days: 'Minimum ' + baseDays.length + ' days.' },
      })
    }
    extraDays = requestedDays - baseDays.length
    if (extraDays > MAX_EXTRA_DAYS) {
      return response.status(400).json({
        error: 'You can add at most ' + MAX_EXTRA_DAYS + ' extra days.',
        fields: { days: 'Maximum ' + (baseDays.length + MAX_EXTRA_DAYS) + ' days.' },
      })
    }
  }
  const planDays = addExtraDays(baseDays, extraDays)
  const altitudeCheck = checkAltitude(planDays)

  // Optional AI day descriptions (words only)
  const aiDescriptions = await writeDayDescriptions(trek.name, planDays)

  const days = []
  for (let index = 0; index < altitudeCheck.days.length; index++) {
    const day = altitudeCheck.days[index]
    const planDay = {
      dayNo: day.dayNo,
      date: addDays(startDate, index),
      place: day.place,
      sleepAltitude: day.sleepAltitude,
      gain: day.gain,
      description: day.description,
    }
    if (aiDescriptions) {
      planDay.description = aiDescriptions[index]
    }
    if (day.warning) {
      planDay.warning = day.warning
    }
    days.push(planDay)
  }

  // Permits: restricted-area days are estimated as the trip minus the first and last travel days
  const daysInArea = Math.max(days.length - 2, 1)
  const permitsResult = await query(
    `SELECT p.* FROM permits p
       JOIN trek_permits tp ON tp.permit_id = p.id
      WHERE tp.trek_id = $1
      ORDER BY p.id`,
    [trek.id]
  )
  const permits = []
  let permitPerPersonNpr = 0
  for (const permit of permitsResult.rows) {
    const feeNpr = permitFeeForPerson(permit, body.nationality, daysInArea, startDate)
    permitPerPersonNpr = permitPerPersonNpr + feeNpr
    permits.push({ name: permit.name, feeNpr, notes: permit.notes || '' })
  }
  const permitTotalNpr = permitPerPersonNpr * travellers

  // Trek price: base price per person, plus a daily rate for each added day
  const basePricePaisa = Number(trek.base_price_paisa)
  const dailyRatePaisa = Math.round(basePricePaisa / trek.days)
  const trekPaisa = (basePricePaisa + extraDays * dailyRatePaisa) * travellers
  const permitsPaisa = permitTotalNpr * 100

  const guideRule = guideRuleFor(trek, body.nationality)

  const plan = {
    trek: { id: trek.id, slug: trek.slug, name: trek.name, region: trek.region },
    startDate,
    endDate: addDays(startDate, days.length - 1),
    nationality: body.nationality,
    travellers,
    days,
    permits,
    permitTotalNpr,
    guideRequired: guideRule.guideRequired,
    guideNote: guideRule.guideNote,
    costBreakdown: {
      trekPaisa,
      permitsPaisa,
      totalPaisa: trekPaisa + permitsPaisa,
    },
    altitudeWarnings: altitudeCheck.warnings,
    descriptionSource: aiDescriptions ? 'ai' : 'catalogue',
    notes: [
      'Permit fees are per person; the total covers all travellers.',
      'Restricted-area days are estimated as ' + daysInArea + ' (the trip without the first and last travel days).',
    ],
  }

  // Save the plan when someone is signed in
  let savedId = null
  if (request.user) {
    const savedRequest = {
      trekSlug,
      startDate,
      days: requestedDays,
      nationality: body.nationality,
      travellers,
    }
    const saved = await query(
      'INSERT INTO itineraries (user_id, trek_id, request, plan) VALUES ($1, $2, $3, $4) RETURNING id',
      [request.user.id, trek.id, JSON.stringify(savedRequest), JSON.stringify(plan)]
    )
    savedId = saved.rows[0].id
  }

  response.json({ plan, savedId })
})

router.get('/itinerary/mine', requireLogin, async (request, response) => {
  const result = await query(
    `SELECT i.id, i.request, i.plan, i.created_at, t.slug, t.name
       FROM itineraries i
       LEFT JOIN treks t ON t.id = i.trek_id
      WHERE i.user_id = $1
      ORDER BY i.created_at DESC
      LIMIT 50`,
    [request.user.id]
  )
  const itineraries = []
  for (const row of result.rows) {
    itineraries.push({
      id: row.id,
      trekSlug: row.slug,
      trekName: row.name,
      request: row.request,
      plan: row.plan,
      createdAt: row.created_at,
    })
  }
  response.json({ itineraries })
})

export default router
