// Weather advisor route: GET /api/weather/:trekSlug?startDate=YYYY-MM-DD
// Gets the Open-Meteo forecast for every night's stop at its sleeping altitude and adds advice.
// If Open-Meteo is down, the days still come back with altitude advice and `available: false`.

import express from 'express'
import { query } from '../../db.js'
import { parseIsoDate, addDays, todayInNepal } from '../shared.js'
import { getPointForecast, ATTRIBUTION } from './openMeteo.js'
import { assessDay } from './advisor.js'

const router = express.Router()

router.get('/weather/:trekSlug', async (request, response) => {
  let startDate = todayInNepal()
  if (request.query.startDate) {
    startDate = parseIsoDate(request.query.startDate)
    if (!startDate) {
      return response.status(400).json({ error: 'Enter the start date as YYYY-MM-DD.', fields: { startDate: 'Invalid date.' } })
    }
  }

  const trekResult = await query('SELECT id, slug, name, latitude, longitude FROM treks WHERE slug = $1', [request.params.trekSlug])
  if (trekResult.rows.length === 0) {
    return response.status(404).json({ error: 'Trek not found.' })
  }
  const trek = trekResult.rows[0]

  const daysResult = await query(
    'SELECT day_no, place, sleep_altitude_m, latitude, longitude FROM trek_days WHERE trek_id = $1 ORDER BY day_no',
    [trek.id]
  )

  // Work out the forecast point for each night (the trek's own point when the day has none)
  const points = []
  for (let index = 0; index < daysResult.rows.length; index++) {
    const row = daysResult.rows[index]
    let latitude = row.latitude
    let longitude = row.longitude
    if (latitude === null || longitude === null) {
      latitude = trek.latitude
      longitude = trek.longitude
    }
    points.push({
      place: row.place,
      altitude: row.sleep_altitude_m,
      date: addDays(startDate, index),
      latitude: latitude === null ? null : Number(latitude),
      longitude: longitude === null ? null : Number(longitude),
    })
  }

  // Fetch all points at the same time; a failed point just has no forecast
  let failedCount = 0
  const forecasts = await Promise.all(points.map(async (point) => {
    if (point.latitude === null || point.longitude === null) {
      return null
    }
    try {
      const byDate = await getPointForecast(point.latitude, point.longitude, point.altitude)
      return byDate[point.date] || null
    } catch (error) {
      failedCount = failedCount + 1
      console.error('Open-Meteo request failed:', error.message)
      return null
    }
  }))

  const days = []
  for (let index = 0; index < points.length; index++) {
    const point = points[index]
    const forecast = forecasts[index]
    const assessment = assessDay(point.altitude, forecast)
    days.push({
      place: point.place,
      altitude: point.altitude,
      date: point.date,
      tempMax: forecast ? forecast.tempMax : null,
      tempMin: forecast ? forecast.tempMin : null,
      snowfall: forecast ? forecast.snowfall : null,
      precipitation: forecast ? forecast.precipitation : null,
      wind: forecast ? forecast.wind : null,
      code: forecast ? forecast.code : null,
      risk: assessment.risk,
      advice: assessment.advice,
    })
  }

  const result = {
    trek: { slug: trek.slug, name: trek.name },
    startDate,
    days,
    available: failedCount === 0,
    attribution: ATTRIBUTION,
  }
  if (failedCount > 0) {
    result.message = 'The weather service could not be reached. Altitude advice is still shown.'
  }
  response.json(result)
})

export default router
