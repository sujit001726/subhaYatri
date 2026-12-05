// Public catalogue: treks, tour packages, hotels and the search box suggestions.
// No sign-in needed. Only approved packages and hotels from approved companies are shown.

import express from 'express'
import { query } from '../db.js'
import { cleanText, toInteger, formatDate } from '../services/validation.js'
import { getTrust } from '../services/trust.js'

const router = express.Router()

const SUGGEST_LIMIT_PER_KIND = 4

function publicTrek(row) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    region: row.region,
    days: row.days,
    maxAltitude: row.max_altitude_m,
    level: row.level,
    pricePaisa: Number(row.base_price_paisa),
    image: row.image,
    tags: row.tags,
    requiresGuide: row.requires_guide,
  }
}

function publicPackage(row) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    days: row.days,
    nights: row.nights,
    route: row.route,
    includes: row.includes,
    pricePaisa: Number(row.price_paisa),
    image: row.image,
    companyId: row.company_id,
    companyName: row.company_name,
  }
}

// Rating and review count for hotels, from reviews of completed stays
async function hotelRatings() {
  const result = await query(
    `SELECT b.hotel_id, COUNT(r.id)::int AS review_count, ROUND(AVG(r.rating)::numeric, 1)::float AS rating
     FROM reviews r JOIN bookings b ON b.id = r.booking_id
     WHERE b.hotel_id IS NOT NULL
     GROUP BY b.hotel_id`
  )
  const ratings = {}
  for (const row of result.rows) {
    ratings[row.hotel_id] = { rating: row.rating, reviewCount: row.review_count }
  }
  return ratings
}

function publicHotel(row, ratings) {
  let rating = null
  let reviewCount = 0
  if (ratings[row.id]) {
    rating = ratings[row.id].rating
    reviewCount = ratings[row.id].reviewCount
  }
  let pricePaisa = Number(row.price_per_night_paisa)
  if (row.lowest_room_paisa !== null && row.lowest_room_paisa !== undefined) {
    pricePaisa = Number(row.lowest_room_paisa)
  }
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    town: row.town,
    district: row.district,
    altitude: row.altitude_m,
    features: row.features,
    pricePaisa,
    image: row.image,
    rating,
    reviewCount,
  }
}

// ---------- Treks ----------

router.get('/treks', async (request, response) => {
  const conditions = []
  const params = []

  const region = cleanText(request.query.region)
  if (region !== '') {
    params.push(region)
    conditions.push('LOWER(region) = LOWER($' + params.length + ')')
  }
  const level = cleanText(request.query.level)
  if (level !== '') {
    params.push(level)
    conditions.push('LOWER(level) = LOWER($' + params.length + ')')
  }
  const maxDays = toInteger(request.query.maxDays)
  if (maxDays !== null) {
    params.push(maxDays)
    conditions.push('days <= $' + params.length)
  }
  const maxPrice = toInteger(request.query.maxPrice)
  if (maxPrice !== null) {
    params.push(maxPrice)
    conditions.push('base_price_paisa <= $' + params.length)
  }
  const search = cleanText(request.query.q)
  if (search !== '') {
    params.push('%' + search + '%')
    const position = params.length
    conditions.push('(name ILIKE $' + position + ' OR region ILIKE $' + position + ' OR array_to_string(tags, \' \') ILIKE $' + position + ')')
  }

  let sql = 'SELECT * FROM treks'
  if (conditions.length > 0) {
    sql = sql + ' WHERE ' + conditions.join(' AND ')
  }
  sql = sql + ' ORDER BY name'

  const result = await query(sql, params)
  const treks = []
  for (const row of result.rows) {
    treks.push(publicTrek(row))
  }
  response.json({ treks })
})

router.get('/treks/:slug', async (request, response) => {
  const trekResult = await query('SELECT * FROM treks WHERE slug = $1', [request.params.slug])
  if (trekResult.rows.length === 0) {
    return response.status(404).json({ error: 'Trek not found.' })
  }
  const trekRow = trekResult.rows[0]
  const trek = publicTrek(trekRow)
  trek.description = trekRow.description
  trek.latitude = trekRow.latitude === null ? null : Number(trekRow.latitude)
  trek.longitude = trekRow.longitude === null ? null : Number(trekRow.longitude)

  const dayResult = await query(
    'SELECT day_no, place, sleep_altitude_m, description FROM trek_days WHERE trek_id = $1 ORDER BY day_no',
    [trekRow.id]
  )
  const days = []
  for (const row of dayResult.rows) {
    days.push({ dayNo: row.day_no, place: row.place, sleepAltitude: row.sleep_altitude_m, description: row.description })
  }

  const permitResult = await query(
    `SELECT p.* FROM permits p JOIN trek_permits tp ON tp.permit_id = p.id
     WHERE tp.trek_id = $1 ORDER BY p.name`,
    [trekRow.id]
  )
  const permits = []
  for (const row of permitResult.rows) {
    permits.push({
      name: row.name,
      feeForeignerNpr: row.fee_foreigner_npr,
      feeSaarcNpr: row.fee_saarc_npr,
      feeNprPerDay: row.fee_npr_per_day,
      notes: row.notes,
    })
  }

  // Companies offering this trek, only if their trekking service is approved
  const offerResult = await query(
    `SELECT ct.company_id, c.name AS company_name, ct.price_paisa, ct.group_size_max
     FROM company_treks ct
     JOIN companies c ON c.id = ct.company_id
     JOIN company_services cs ON cs.company_id = c.id AND cs.service = 'trekking' AND cs.status = 'approved'
     WHERE ct.trek_id = $1 AND ct.is_active = true
     ORDER BY ct.price_paisa`,
    [trekRow.id]
  )
  const offers = []
  for (const row of offerResult.rows) {
    const trust = await getTrust('company', row.company_id)
    offers.push({
      companyId: row.company_id,
      companyName: row.company_name,
      pricePaisa: Number(row.price_paisa),
      groupSizeMax: row.group_size_max,
      trustScore: trust.score,
      rating: trust.rating,
      reviewCount: trust.reviewCount,
    })
  }

  response.json({ trek, days, permits, offers })
})

// ---------- Packages ----------

router.get('/packages', async (request, response) => {
  const conditions = ["p.status = 'approved'"]
  const params = []

  const type = cleanText(request.query.type)
  if (type !== '') {
    params.push(type)
    conditions.push('LOWER(p.type) = LOWER($' + params.length + ')')
  }
  const search = cleanText(request.query.q)
  if (search !== '') {
    params.push('%' + search + '%')
    conditions.push('(p.name ILIKE $' + params.length + ' OR p.route ILIKE $' + params.length + ')')
  }

  const result = await query(
    `SELECT p.*, c.name AS company_name FROM packages p
     JOIN companies c ON c.id = p.company_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY p.created_at DESC`,
    params
  )

  // Several packages share a company, so score each company once
  const trustByCompany = {}
  const packages = []
  for (const row of result.rows) {
    if (trustByCompany[row.company_id] === undefined) {
      const trust = await getTrust('company', row.company_id)
      trustByCompany[row.company_id] = trust.score
    }
    const item = publicPackage(row)
    item.trustScore = trustByCompany[row.company_id]
    packages.push(item)
  }
  response.json({ packages })
})

router.get('/packages/:id', async (request, response) => {
  const packageId = toInteger(request.params.id)
  if (packageId === null) {
    return response.status(404).json({ error: 'Package not found.' })
  }
  const result = await query(
    `SELECT p.*, c.name AS company_name, c.address AS company_address, c.logo AS company_logo
     FROM packages p JOIN companies c ON c.id = p.company_id
     WHERE p.id = $1 AND p.status = 'approved'`,
    [packageId]
  )
  if (result.rows.length === 0) {
    return response.status(404).json({ error: 'Package not found.' })
  }
  const row = result.rows[0]
  const trust = await getTrust('company', row.company_id)
  const company = {
    id: row.company_id,
    name: row.company_name,
    address: row.company_address,
    logo: row.company_logo,
    trustScore: trust.score,
    trustLabel: trust.label,
    rating: trust.rating,
    reviewCount: trust.reviewCount,
    completedTrips: trust.completedTrips,
  }
  const travelPackage = publicPackage(row)
  travelPackage.trustScore = trust.score
  response.json({ package: travelPackage, company })
})

// ---------- Hotels ----------

const HOTEL_SELECT = `
  SELECT h.*, c.name AS company_name,
    (SELECT MIN(r.price_per_night_paisa) FROM rooms r WHERE r.hotel_id = h.id AND r.is_active = true) AS lowest_room_paisa
  FROM hotels h JOIN companies c ON c.id = h.company_id`

router.get('/hotels', async (request, response) => {
  const conditions = ["h.status = 'approved'"]
  const params = []

  const town = cleanText(request.query.town)
  if (town !== '') {
    params.push(town)
    conditions.push('LOWER(h.town) = LOWER($' + params.length + ')')
  }
  const search = cleanText(request.query.q)
  if (search !== '') {
    params.push('%' + search + '%')
    const position = params.length
    conditions.push('(h.name ILIKE $' + position + ' OR h.town ILIKE $' + position + ' OR h.district ILIKE $' + position + ')')
  }

  const result = await query(HOTEL_SELECT + ' WHERE ' + conditions.join(' AND ') + ' ORDER BY h.name', params)
  const ratings = await hotelRatings()
  const hotels = []
  for (const row of result.rows) {
    hotels.push(publicHotel(row, ratings))
  }
  response.json({ hotels })
})

router.get('/hotels/:id', async (request, response) => {
  const hotelId = toInteger(request.params.id)
  if (hotelId === null) {
    return response.status(404).json({ error: 'Hotel not found.' })
  }
  const result = await query(HOTEL_SELECT + " WHERE h.id = $1 AND h.status = 'approved'", [hotelId])
  if (result.rows.length === 0) {
    return response.status(404).json({ error: 'Hotel not found.' })
  }
  const row = result.rows[0]
  const ratings = await hotelRatings()
  const hotel = publicHotel(row, ratings)
  hotel.description = row.description
  hotel.companyId = row.company_id
  hotel.companyName = row.company_name

  const roomResult = await query(
    'SELECT * FROM rooms WHERE hotel_id = $1 AND is_active = true ORDER BY price_per_night_paisa',
    [hotelId]
  )
  const rooms = []
  for (const room of roomResult.rows) {
    rooms.push({
      id: room.id,
      name: room.name,
      capacity: room.capacity,
      quantity: room.quantity,
      pricePaisa: Number(room.price_per_night_paisa),
      features: room.features,
      image: room.image,
    })
  }

  const reviewResult = await query(
    `SELECT r.id, r.rating, r.comment, r.created_at, u.full_name, u.country, b.start_date
     FROM reviews r
     JOIN bookings b ON b.id = r.booking_id
     JOIN users u ON u.id = r.author_id
     WHERE b.hotel_id = $1
     ORDER BY r.created_at DESC LIMIT 20`,
    [hotelId]
  )
  const reviews = []
  for (const review of reviewResult.rows) {
    reviews.push({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      authorName: review.full_name,
      authorCountry: review.country,
      stayDate: formatDate(review.start_date),
      createdAt: review.created_at,
    })
  }

  response.json({ hotel, rooms, reviews })
})

// ---------- Search suggestions ----------

router.get('/search/suggest', async (request, response) => {
  const search = cleanText(request.query.q)
  if (search.length < 2) {
    return response.json({ results: [] })
  }
  const pattern = '%' + search + '%'
  const results = []

  const treks = await query(
    'SELECT id, slug, name, region, days, image FROM treks WHERE name ILIKE $1 OR region ILIKE $1 ORDER BY name LIMIT $2',
    [pattern, SUGGEST_LIMIT_PER_KIND]
  )
  for (const row of treks.rows) {
    results.push({ kind: 'Trek', id: row.id, slug: row.slug, name: row.name, meta: row.region + ' · ' + row.days + ' days', image: row.image })
  }

  const packages = await query(
    `SELECT id, name, route, days, nights, image FROM packages
     WHERE status = 'approved' AND (name ILIKE $1 OR route ILIKE $1) ORDER BY name LIMIT $2`,
    [pattern, SUGGEST_LIMIT_PER_KIND]
  )
  for (const row of packages.rows) {
    let nightsText = row.nights + ' Nights'
    if (row.nights === 1) {
      nightsText = '1 Night'
    }
    results.push({ kind: 'Package', id: row.id, name: row.name, meta: row.days + ' Days ' + nightsText + ' · ' + row.route, image: row.image })
  }

  const hotels = await query(
    `SELECT id, name, town, district, image FROM hotels
     WHERE status = 'approved' AND (name ILIKE $1 OR town ILIKE $1 OR district ILIKE $1) ORDER BY name LIMIT $2`,
    [pattern, SUGGEST_LIMIT_PER_KIND]
  )
  for (const row of hotels.rows) {
    results.push({ kind: 'Hotel', id: row.id, name: row.name, meta: row.town + ', ' + row.district, image: row.image })
  }

  response.json({ results })
})

export default router
