// Business dashboard API: treks and guides (trekking), packages (tours), hotels and rooms (hotel),
// service requests and company stats. Each module only works once its service is approved,
// and every query is limited to the signed-in user's own company.

import express from 'express'
import { query, withTransaction } from '../db.js'
import { requireCompany, requireService, COMPANY_SERVICES } from '../services/companyAccess.js'
import { notify, notifyAdmins } from '../services/notifications.js'
import { getTrust } from '../services/trust.js'
import {
  cleanText, toInteger, isPositiveInteger, cleanTextList, formatDate, sendFieldErrors, todayString,
} from '../services/validation.js'

const router = express.Router()

const DEFAULT_GROUP_SIZE = 12
const UPCOMING_LIMIT = 5

function isNonNegativeInteger(value) {
  const number = toInteger(value)
  return number !== null && number >= 0
}

// ---------- Treks (trekking) ----------

function publicCompanyTrek(row) {
  return {
    id: row.id,
    trekId: row.trek_id,
    slug: row.slug,
    name: row.name,
    region: row.region,
    days: row.days,
    image: row.image,
    basePricePaisa: Number(row.base_price_paisa),
    pricePaisa: Number(row.price_paisa),
    groupSizeMax: row.group_size_max,
    isActive: row.is_active,
  }
}

const COMPANY_TREK_SELECT = `
  SELECT ct.*, t.slug, t.name, t.region, t.days, t.image, t.base_price_paisa
  FROM company_treks ct JOIN treks t ON t.id = ct.trek_id`

router.get('/treks', requireService('trekking'), async (request, response) => {
  const result = await query(COMPANY_TREK_SELECT + ' WHERE ct.company_id = $1 ORDER BY t.name', [request.company.id])
  const treks = []
  for (const row of result.rows) {
    treks.push(publicCompanyTrek(row))
  }
  response.json({ treks })
})

router.post('/treks', requireService('trekking'), async (request, response) => {
  const body = request.body
  const errors = {}
  if (!isPositiveInteger(body.trekId)) {
    errors.trekId = 'Choose a trek.'
  }
  if (!isNonNegativeInteger(body.pricePaisa)) {
    errors.pricePaisa = 'Enter a price in paisa.'
  }
  if (body.groupSizeMax !== undefined && !isPositiveInteger(body.groupSizeMax)) {
    errors.groupSizeMax = 'Group size must be at least 1.'
  }
  if (Object.keys(errors).length > 0) {
    return sendFieldErrors(response, errors)
  }

  const trek = await query('SELECT id FROM treks WHERE id = $1', [body.trekId])
  if (trek.rows.length === 0) {
    return sendFieldErrors(response, { trekId: 'This trek does not exist.' })
  }

  let groupSizeMax = DEFAULT_GROUP_SIZE
  if (body.groupSizeMax !== undefined) {
    groupSizeMax = toInteger(body.groupSizeMax)
  }
  let isActive = true
  if (body.isActive === false) {
    isActive = false
  }

  const inserted = await query(
    `INSERT INTO company_treks (company_id, trek_id, price_paisa, group_size_max, is_active)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (company_id, trek_id) DO NOTHING
     RETURNING id`,
    [request.company.id, body.trekId, body.pricePaisa, groupSizeMax, isActive]
  )
  if (inserted.rows.length === 0) {
    return response.status(409).json({ error: 'You already offer this trek. Edit the existing offer instead.' })
  }
  const result = await query(COMPANY_TREK_SELECT + ' WHERE ct.id = $1', [inserted.rows[0].id])
  response.status(201).json({ trek: publicCompanyTrek(result.rows[0]) })
})

router.patch('/treks/:id', requireService('trekking'), async (request, response) => {
  const offerId = toInteger(request.params.id)
  const existing = await query('SELECT * FROM company_treks WHERE id = $1 AND company_id = $2', [offerId, request.company.id])
  if (existing.rows.length === 0) {
    return response.status(404).json({ error: 'Trek offer not found.' })
  }
  const current = existing.rows[0]
  const body = request.body
  const errors = {}

  let pricePaisa = current.price_paisa
  if (body.pricePaisa !== undefined) {
    if (!isNonNegativeInteger(body.pricePaisa)) {
      errors.pricePaisa = 'Enter a price in paisa.'
    }
    pricePaisa = body.pricePaisa
  }
  let groupSizeMax = current.group_size_max
  if (body.groupSizeMax !== undefined) {
    if (!isPositiveInteger(body.groupSizeMax)) {
      errors.groupSizeMax = 'Group size must be at least 1.'
    }
    groupSizeMax = body.groupSizeMax
  }
  let isActive = current.is_active
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== 'boolean') {
      errors.isActive = 'Must be true or false.'
    }
    isActive = body.isActive
  }
  if (Object.keys(errors).length > 0) {
    return sendFieldErrors(response, errors)
  }

  await query(
    'UPDATE company_treks SET price_paisa = $1, group_size_max = $2, is_active = $3 WHERE id = $4',
    [pricePaisa, groupSizeMax, isActive, offerId]
  )
  const result = await query(COMPANY_TREK_SELECT + ' WHERE ct.id = $1', [offerId])
  response.json({ trek: publicCompanyTrek(result.rows[0]) })
})

router.delete('/treks/:id', requireService('trekking'), async (request, response) => {
  const offerId = toInteger(request.params.id)
  const deleted = await query(
    'DELETE FROM company_treks WHERE id = $1 AND company_id = $2 RETURNING id',
    [offerId, request.company.id]
  )
  if (deleted.rows.length === 0) {
    return response.status(404).json({ error: 'Trek offer not found.' })
  }
  response.json({ ok: true })
})

// ---------- Guides (trekking) ----------

router.get('/guides', requireService('trekking'), async (request, response) => {
  const result = await query(
    `SELECT g.*, u.full_name, u.email, u.phone
     FROM guides g JOIN users u ON u.id = g.user_id
     WHERE g.company_id = $1 ORDER BY u.full_name`,
    [request.company.id]
  )
  const guides = []
  for (const row of result.rows) {
    guides.push({
      id: row.id,
      userId: row.user_id,
      fullName: row.full_name,
      email: row.email,
      phone: row.phone,
      licenceNo: row.licence_no,
      licenceExpiry: formatDate(row.licence_expiry),
      verificationStatus: row.verification_status,
      languages: row.languages,
      experienceYears: row.experience_years,
    })
  }
  response.json({ guides })
})

router.post('/guides/invite', requireService('trekking'), async (request, response) => {
  const email = cleanText(request.body.email).toLowerCase()
  if (!email.includes('@')) {
    return sendFieldErrors(response, { email: 'Enter the guide\'s email address.' })
  }
  const result = await query(
    `SELECT g.id, g.company_id, u.id AS user_id, u.full_name
     FROM users u JOIN guides g ON g.user_id = u.id
     WHERE u.email = $1 AND u.role = 'guide'`,
    [email]
  )
  if (result.rows.length === 0) {
    return response.status(404).json({
      error: 'No guide account uses this email. Ask the guide to sign up as a guide first.',
      fields: { email: 'No guide account found.' },
    })
  }
  const guide = result.rows[0]
  if (guide.company_id === request.company.id) {
    return response.status(409).json({ error: guide.full_name + ' is already on your team.' })
  }
  if (guide.company_id !== null) {
    return response.status(409).json({ error: 'This guide already works with another company.' })
  }

  await withTransaction(async (client) => {
    await client.query('UPDATE guides SET company_id = $1 WHERE id = $2', [request.company.id, guide.id])
    await notify(client, guide.user_id, 'Added to a Company',
      request.company.name + ' added you to its guide team.', '/dashboard')
  })
  response.status(201).json({ ok: true, guide: { id: guide.id, fullName: guide.full_name } })
})

// ---------- Packages (tours) ----------

function publicCompanyPackage(row) {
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
    status: row.status,
    createdAt: row.created_at,
  }
}

// Checks a package body. When isPartial is true (PATCH), missing fields are allowed.
function validatePackage(body, isPartial) {
  const errors = {}
  if (!isPartial || body.name !== undefined) {
    if (cleanText(body.name).length < 3) {
      errors.name = 'Enter a package name.'
    }
  }
  if (!isPartial || body.type !== undefined) {
    if (cleanText(body.type) === '') {
      errors.type = 'Enter a package type, for example Pilgrimage.'
    }
  }
  if (!isPartial || body.days !== undefined) {
    if (!isPositiveInteger(body.days)) {
      errors.days = 'Days must be at least 1.'
    }
  }
  if (!isPartial || body.nights !== undefined) {
    if (!isNonNegativeInteger(body.nights)) {
      errors.nights = 'Nights cannot be negative.'
    }
  }
  if (!isPartial || body.route !== undefined) {
    if (cleanText(body.route) === '') {
      errors.route = 'Enter the route.'
    }
  }
  if (!isPartial || body.pricePaisa !== undefined) {
    if (!isNonNegativeInteger(body.pricePaisa)) {
      errors.pricePaisa = 'Enter a price in paisa.'
    }
  }
  if (body.includes !== undefined && !Array.isArray(body.includes)) {
    errors.includes = 'Includes must be a list.'
  }
  return errors
}

router.get('/packages', requireService('tours'), async (request, response) => {
  const result = await query(
    "SELECT * FROM packages WHERE company_id = $1 AND status <> 'archived' ORDER BY created_at DESC",
    [request.company.id]
  )
  const packages = []
  for (const row of result.rows) {
    packages.push(publicCompanyPackage(row))
  }
  response.json({ packages })
})

router.post('/packages', requireService('tours'), async (request, response) => {
  const body = request.body
  const errors = validatePackage(body, false)
  if (Object.keys(errors).length > 0) {
    return sendFieldErrors(response, errors)
  }
  // New packages wait for admin approval before they are listed
  const inserted = await withTransaction(async (client) => {
    const result = await client.query(
      `INSERT INTO packages (company_id, name, type, days, nights, route, includes, price_paisa, image, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'pending') RETURNING *`,
      [request.company.id, cleanText(body.name), cleanText(body.type), body.days, body.nights,
        cleanText(body.route), cleanTextList(body.includes), body.pricePaisa, cleanText(body.image) || null]
    )
    await notifyAdmins(client, 'Package Awaiting Approval', request.company.name + ' submitted "' + cleanText(body.name) + '".', '/dashboard/approvals')
    return result.rows[0]
  })
  response.status(201).json({ package: publicCompanyPackage(inserted) })
})

router.patch('/packages/:id', requireService('tours'), async (request, response) => {
  const packageId = toInteger(request.params.id)
  const existing = await query(
    "SELECT * FROM packages WHERE id = $1 AND company_id = $2 AND status <> 'archived'",
    [packageId, request.company.id]
  )
  if (existing.rows.length === 0) {
    return response.status(404).json({ error: 'Package not found.' })
  }
  const body = request.body
  const errors = validatePackage(body, true)
  if (Object.keys(errors).length > 0) {
    return sendFieldErrors(response, errors)
  }

  const current = existing.rows[0]
  const name = body.name !== undefined ? cleanText(body.name) : current.name
  const type = body.type !== undefined ? cleanText(body.type) : current.type
  const days = body.days !== undefined ? body.days : current.days
  const nights = body.nights !== undefined ? body.nights : current.nights
  const route = body.route !== undefined ? cleanText(body.route) : current.route
  const includes = body.includes !== undefined ? cleanTextList(body.includes) : current.includes
  const pricePaisa = body.pricePaisa !== undefined ? body.pricePaisa : current.price_paisa
  const image = body.image !== undefined ? cleanText(body.image) || null : current.image

  // A rejected package goes back into the approval queue after it is edited
  let status = current.status
  if (status === 'rejected') {
    status = 'pending'
  }

  const updated = await query(
    `UPDATE packages SET name = $1, type = $2, days = $3, nights = $4, route = $5, includes = $6,
       price_paisa = $7, image = $8, status = $9
     WHERE id = $10 RETURNING *`,
    [name, type, days, nights, route, includes, pricePaisa, image, status, packageId]
  )
  response.json({ package: publicCompanyPackage(updated.rows[0]) })
})

// Packages are archived, not deleted, so old bookings keep their details
router.delete('/packages/:id', requireService('tours'), async (request, response) => {
  const packageId = toInteger(request.params.id)
  const updated = await query(
    "UPDATE packages SET status = 'archived' WHERE id = $1 AND company_id = $2 AND status <> 'archived' RETURNING id",
    [packageId, request.company.id]
  )
  if (updated.rows.length === 0) {
    return response.status(404).json({ error: 'Package not found.' })
  }
  response.json({ ok: true })
})

// ---------- Hotels and rooms (hotel) ----------

function publicCompanyHotel(row) {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    town: row.town,
    district: row.district,
    altitude: row.altitude_m,
    features: row.features,
    pricePaisa: Number(row.price_per_night_paisa),
    image: row.image,
    description: row.description,
    status: row.status,
    roomCount: row.room_count === undefined ? undefined : Number(row.room_count),
    createdAt: row.created_at,
  }
}

function publicRoom(row) {
  return {
    id: row.id,
    hotelId: row.hotel_id,
    name: row.name,
    capacity: row.capacity,
    quantity: row.quantity,
    pricePaisa: Number(row.price_per_night_paisa),
    features: row.features,
    image: row.image,
    isActive: row.is_active,
  }
}

function validateHotel(body, isPartial) {
  const errors = {}
  if (!isPartial || body.name !== undefined) {
    if (cleanText(body.name).length < 3) {
      errors.name = 'Enter the property name.'
    }
  }
  if (!isPartial || body.type !== undefined) {
    if (cleanText(body.type) === '') {
      errors.type = 'Enter the property type, for example Mountain Lodge.'
    }
  }
  if (!isPartial || body.town !== undefined) {
    if (cleanText(body.town) === '') {
      errors.town = 'Enter the town.'
    }
  }
  if (!isPartial || body.district !== undefined) {
    if (cleanText(body.district) === '') {
      errors.district = 'Enter the district.'
    }
  }
  if (body.altitude !== undefined && body.altitude !== null && !isNonNegativeInteger(body.altitude)) {
    errors.altitude = 'Altitude must be a whole number of metres.'
  }
  if (body.pricePaisa !== undefined && !isNonNegativeInteger(body.pricePaisa)) {
    errors.pricePaisa = 'Enter a price in paisa.'
  }
  if (body.features !== undefined && !Array.isArray(body.features)) {
    errors.features = 'Features must be a list.'
  }
  return errors
}

// Loads a hotel only if it belongs to the signed-in company
async function findOwnHotel(hotelId, companyId) {
  const result = await query(
    "SELECT * FROM hotels WHERE id = $1 AND company_id = $2 AND status <> 'archived'",
    [hotelId, companyId]
  )
  if (result.rows.length === 0) {
    return null
  }
  return result.rows[0]
}

// Keeps the hotel's "from" price equal to its cheapest active room
async function refreshHotelPrice(hotelId) {
  await query(
    `UPDATE hotels SET price_per_night_paisa = COALESCE(
       (SELECT MIN(price_per_night_paisa) FROM rooms WHERE hotel_id = $1 AND is_active = true),
       price_per_night_paisa)
     WHERE id = $1`,
    [hotelId]
  )
}

router.get('/hotels', requireService('hotel'), async (request, response) => {
  const result = await query(
    `SELECT h.*, (SELECT COUNT(*) FROM rooms r WHERE r.hotel_id = h.id AND r.is_active = true) AS room_count
     FROM hotels h WHERE h.company_id = $1 AND h.status <> 'archived' ORDER BY h.name`,
    [request.company.id]
  )
  const hotels = []
  for (const row of result.rows) {
    hotels.push(publicCompanyHotel(row))
  }
  response.json({ hotels })
})

router.post('/hotels', requireService('hotel'), async (request, response) => {
  const body = request.body
  const errors = validateHotel(body, false)
  if (Object.keys(errors).length > 0) {
    return sendFieldErrors(response, errors)
  }
  let altitude = null
  if (body.altitude !== undefined && body.altitude !== null) {
    altitude = toInteger(body.altitude)
  }
  let pricePaisa = 0
  if (body.pricePaisa !== undefined) {
    pricePaisa = toInteger(body.pricePaisa)
  }

  const hotel = await withTransaction(async (client) => {
    const result = await client.query(
      `INSERT INTO hotels (company_id, name, type, town, district, altitude_m, features, price_per_night_paisa, image, description, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending') RETURNING *`,
      [request.company.id, cleanText(body.name), cleanText(body.type), cleanText(body.town), cleanText(body.district),
        altitude, cleanTextList(body.features), pricePaisa, cleanText(body.image) || null, cleanText(body.description) || null]
    )
    await notifyAdmins(client, 'Property Awaiting Approval', request.company.name + ' submitted "' + cleanText(body.name) + '".', '/dashboard/approvals')
    return result.rows[0]
  })
  response.status(201).json({ hotel: publicCompanyHotel(hotel) })
})

router.patch('/hotels/:id', requireService('hotel'), async (request, response) => {
  const current = await findOwnHotel(toInteger(request.params.id), request.company.id)
  if (!current) {
    return response.status(404).json({ error: 'Property not found.' })
  }
  const body = request.body
  const errors = validateHotel(body, true)
  if (Object.keys(errors).length > 0) {
    return sendFieldErrors(response, errors)
  }

  const name = body.name !== undefined ? cleanText(body.name) : current.name
  const type = body.type !== undefined ? cleanText(body.type) : current.type
  const town = body.town !== undefined ? cleanText(body.town) : current.town
  const district = body.district !== undefined ? cleanText(body.district) : current.district
  const altitude = body.altitude !== undefined ? toInteger(body.altitude) : current.altitude_m
  const features = body.features !== undefined ? cleanTextList(body.features) : current.features
  const image = body.image !== undefined ? cleanText(body.image) || null : current.image
  const description = body.description !== undefined ? cleanText(body.description) || null : current.description

  let status = current.status
  if (status === 'rejected') {
    status = 'pending'
  }

  const updated = await query(
    `UPDATE hotels SET name = $1, type = $2, town = $3, district = $4, altitude_m = $5, features = $6,
       image = $7, description = $8, status = $9
     WHERE id = $10 RETURNING *`,
    [name, type, town, district, altitude, features, image, description, status, current.id]
  )
  response.json({ hotel: publicCompanyHotel(updated.rows[0]) })
})

function validateRoom(body, isPartial) {
  const errors = {}
  if (!isPartial || body.name !== undefined) {
    if (cleanText(body.name) === '') {
      errors.name = 'Enter the room name.'
    }
  }
  if (!isPartial || body.capacity !== undefined) {
    if (!isPositiveInteger(body.capacity)) {
      errors.capacity = 'Capacity must be at least 1.'
    }
  }
  if (body.quantity !== undefined && !isNonNegativeInteger(body.quantity)) {
    errors.quantity = 'Quantity cannot be negative.'
  }
  if (!isPartial || body.pricePaisa !== undefined) {
    if (!isNonNegativeInteger(body.pricePaisa)) {
      errors.pricePaisa = 'Enter a nightly price in paisa.'
    }
  }
  if (body.features !== undefined && !Array.isArray(body.features)) {
    errors.features = 'Features must be a list.'
  }
  if (body.isActive !== undefined && typeof body.isActive !== 'boolean') {
    errors.isActive = 'Must be true or false.'
  }
  return errors
}

router.get('/hotels/:id/rooms', requireService('hotel'), async (request, response) => {
  const hotel = await findOwnHotel(toInteger(request.params.id), request.company.id)
  if (!hotel) {
    return response.status(404).json({ error: 'Property not found.' })
  }
  const result = await query('SELECT * FROM rooms WHERE hotel_id = $1 ORDER BY price_per_night_paisa', [hotel.id])
  const rooms = []
  for (const row of result.rows) {
    rooms.push(publicRoom(row))
  }
  response.json({ rooms })
})

router.post('/hotels/:id/rooms', requireService('hotel'), async (request, response) => {
  const hotel = await findOwnHotel(toInteger(request.params.id), request.company.id)
  if (!hotel) {
    return response.status(404).json({ error: 'Property not found.' })
  }
  const body = request.body
  const errors = validateRoom(body, false)
  if (Object.keys(errors).length > 0) {
    return sendFieldErrors(response, errors)
  }
  let quantity = 1
  if (body.quantity !== undefined) {
    quantity = toInteger(body.quantity)
  }
  const inserted = await query(
    `INSERT INTO rooms (hotel_id, name, capacity, quantity, price_per_night_paisa, features, image)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [hotel.id, cleanText(body.name), body.capacity, quantity, body.pricePaisa, cleanTextList(body.features), cleanText(body.image) || null]
  )
  await refreshHotelPrice(hotel.id)
  response.status(201).json({ room: publicRoom(inserted.rows[0]) })
})

router.patch('/hotels/:id/rooms/:roomId', requireService('hotel'), async (request, response) => {
  const hotel = await findOwnHotel(toInteger(request.params.id), request.company.id)
  if (!hotel) {
    return response.status(404).json({ error: 'Property not found.' })
  }
  const existing = await query('SELECT * FROM rooms WHERE id = $1 AND hotel_id = $2', [toInteger(request.params.roomId), hotel.id])
  if (existing.rows.length === 0) {
    return response.status(404).json({ error: 'Room not found.' })
  }
  const body = request.body
  const errors = validateRoom(body, true)
  if (Object.keys(errors).length > 0) {
    return sendFieldErrors(response, errors)
  }

  const current = existing.rows[0]
  const name = body.name !== undefined ? cleanText(body.name) : current.name
  const capacity = body.capacity !== undefined ? body.capacity : current.capacity
  const quantity = body.quantity !== undefined ? body.quantity : current.quantity
  const pricePaisa = body.pricePaisa !== undefined ? body.pricePaisa : current.price_per_night_paisa
  const features = body.features !== undefined ? cleanTextList(body.features) : current.features
  const image = body.image !== undefined ? cleanText(body.image) || null : current.image
  const isActive = body.isActive !== undefined ? body.isActive : current.is_active

  const updated = await query(
    `UPDATE rooms SET name = $1, capacity = $2, quantity = $3, price_per_night_paisa = $4, features = $5,
       image = $6, is_active = $7
     WHERE id = $8 RETURNING *`,
    [name, capacity, quantity, pricePaisa, features, image, isActive, current.id]
  )
  await refreshHotelPrice(hotel.id)
  response.json({ room: publicRoom(updated.rows[0]) })
})

// Rooms with bookings are switched off instead of deleted, so booking history stays intact
router.delete('/hotels/:id/rooms/:roomId', requireService('hotel'), async (request, response) => {
  const hotel = await findOwnHotel(toInteger(request.params.id), request.company.id)
  if (!hotel) {
    return response.status(404).json({ error: 'Property not found.' })
  }
  const roomId = toInteger(request.params.roomId)
  const existing = await query('SELECT id FROM rooms WHERE id = $1 AND hotel_id = $2', [roomId, hotel.id])
  if (existing.rows.length === 0) {
    return response.status(404).json({ error: 'Room not found.' })
  }
  const bookings = await query('SELECT COUNT(*)::int AS total FROM bookings WHERE room_id = $1', [roomId])
  if (bookings.rows[0].total > 0) {
    await query('UPDATE rooms SET is_active = false WHERE id = $1', [roomId])
  } else {
    await query('DELETE FROM rooms WHERE id = $1', [roomId])
  }
  await refreshHotelPrice(hotel.id)
  response.json({ ok: true })
})

// ---------- Services and stats (any business account) ----------

router.post('/services', requireCompany, async (request, response) => {
  const service = cleanText(request.body.service)
  if (!COMPANY_SERVICES.includes(service)) {
    return sendFieldErrors(response, { service: 'Choose trekking, tours or hotel.' })
  }
  const existing = await query(
    'SELECT status FROM company_services WHERE company_id = $1 AND service = $2',
    [request.company.id, service]
  )
  if (existing.rows.length > 0 && existing.rows[0].status !== 'rejected') {
    return response.status(409).json({ error: 'This service is already ' + existing.rows[0].status + '.' })
  }

  await withTransaction(async (client) => {
    // A rejected request can be sent again
    await client.query(
      `INSERT INTO company_services (company_id, service, status, requested_at)
       VALUES ($1, $2, 'pending', now())
       ON CONFLICT (company_id, service)
       DO UPDATE SET status = 'pending', requested_at = now(), reviewed_by = NULL, reviewed_at = NULL, note = NULL`,
      [request.company.id, service]
    )
    await notifyAdmins(client, 'Service Request', request.company.name + ' asked to add the ' + service + ' service.', '/dashboard/approvals')
  })
  response.status(201).json({ service: { service, status: 'pending' } })
})

router.get('/stats', requireCompany, async (request, response) => {
  const companyId = request.company.id

  const bookingCount = await query('SELECT COUNT(*)::int AS total FROM bookings WHERE company_id = $1', [companyId])
  const revenue = await query(
    'SELECT COALESCE(SUM(po.amount_paisa), 0) AS total FROM payouts po WHERE po.payee_user_id = $1',
    [request.user.id]
  )
  const held = await query(
    `SELECT COALESCE(SUM(p.amount_paisa), 0) AS total
     FROM payments p JOIN bookings b ON b.id = p.booking_id
     WHERE b.company_id = $1 AND p.status IN ('paid_held', 'release_pending')`,
    [companyId]
  )
  const trust = await getTrust('company', companyId)

  const upcomingResult = await query(
    `SELECT b.id, b.booking_type, b.status, b.start_date, b.travellers_count, u.full_name AS traveller_name,
       COALESCE(t.name, p.name, h.name) AS title
     FROM bookings b
     JOIN users u ON u.id = b.traveller_id
     LEFT JOIN treks t ON t.id = b.trek_id
     LEFT JOIN packages p ON p.id = b.package_id
     LEFT JOIN hotels h ON h.id = b.hotel_id
     WHERE b.company_id = $1 AND b.start_date >= $2 AND b.status IN ('requested', 'accepted', 'paid')
     ORDER BY b.start_date LIMIT $3`,
    [companyId, todayString(), UPCOMING_LIMIT]
  )
  const upcoming = []
  for (const row of upcomingResult.rows) {
    upcoming.push({
      id: row.id,
      type: row.booking_type,
      title: row.title,
      status: row.status,
      startDate: formatDate(row.start_date),
      travellers: row.travellers_count,
      travellerName: row.traveller_name,
    })
  }

  response.json({
    bookings: bookingCount.rows[0].total,
    revenuePaisa: Number(revenue.rows[0].total),
    heldPaisa: Number(held.rows[0].total),
    trustScore: trust.score,
    rating: trust.rating,
    reviewCount: trust.reviewCount,
    upcoming,
  })
})

export default router
