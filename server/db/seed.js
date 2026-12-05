// Fills the database with the admin account, permits, treks, demo partners and demo bookings.
// Safe to run more than once: existing rows are skipped, and demo bookings are added only on the first run.
// Permit fees: DNPWC / NTB figures as of late 2025 (see docs/PLAN.md for sources).

import bcrypt from 'bcryptjs'
import "dotenv/config"
import { pool } from '../src/db.js'

const BCRYPT_ROUNDS = 12

const PERMITS = [
  { name: 'Sagarmatha National Park', foreigner: 3000, saarc: 1500, nprPerDay: null, notes: 'Plus 13% VAT' },
  { name: 'Khumbu Pasang Lhamu Rural Municipality', foreigner: 3000, saarc: 3000, nprPerDay: null, notes: 'Local trek card; replaces TIMS in Khumbu' },
  { name: 'Annapurna Conservation Area (ACAP)', foreigner: 3000, saarc: 1000, nprPerDay: null, notes: null },
  { name: 'Langtang National Park', foreigner: 3000, saarc: 1500, nprPerDay: null, notes: null },
  { name: 'Manaslu Conservation Area (MCAP)', foreigner: 3000, saarc: 1000, nprPerDay: null, notes: null },
  { name: 'Manaslu Restricted Area Permit', foreigner: null, saarc: null, nprPerDay: 2025, notes: 'Sep–Nov: NPR 13,500 for the first week, then NPR 2,025 per day. Dec–Aug: NPR 10,125, then NPR 1,350 per day.' },
  { name: 'Upper Mustang Restricted Area Permit', foreigner: null, saarc: null, nprPerDay: 6750, notes: 'NPR 6,750 per person per day (set in USD by the government; converted at NPR 135)' },
  { name: 'TIMS Card', foreigner: 2000, saarc: 1000, nprPerDay: null, notes: 'Issued through agencies; not needed in Khumbu' },
]

// [slug, name, region, days, max altitude, level, price in rupees, lat, lng, image, permits, tags]
const TREKS = [
  ['ebc', 'Everest Base Camp', 'Khumbu', 14, 5364, 'Challenging', 135000, 27.9881, 86.925, '/images/ebc.jpg', ['Sagarmatha National Park', 'Khumbu Pasang Lhamu Rural Municipality'], ['high-altitude', 'glacier', 'sherpa-culture']],
  ['annapurna', 'Annapurna Circuit', 'Annapurna', 14, 5416, 'Challenging', 110000, 28.7949, 83.9384, '/images/annapurna.jpg', ['Annapurna Conservation Area (ACAP)', 'TIMS Card'], ['high-pass', 'villages', 'diverse']],
  ['gokyo', 'Gokyo Lakes', 'Khumbu', 12, 5357, 'Challenging', 125000, 27.9556, 86.6942, '/images/gokyo.jpg', ['Sagarmatha National Park', 'Khumbu Pasang Lhamu Rural Municipality'], ['lakes', 'high-altitude', 'glacier']],
  ['langtang', 'Langtang Valley', 'Langtang', 8, 4773, 'Moderate', 58000, 28.2113, 85.5546, '/images/langtang.jpg', ['Langtang National Park', 'TIMS Card'], ['short', 'valley', 'tamang-culture']],
  ['manaslu', 'Manaslu Circuit', 'Gorkha', 15, 5106, 'Challenging', 160000, 28.5497, 84.5597, '/images/manaslu.jpg', ['Manaslu Conservation Area (MCAP)', 'Manaslu Restricted Area Permit', 'Annapurna Conservation Area (ACAP)'], ['remote', 'high-pass', 'restricted']],
  ['mustang', 'Upper Mustang', 'Mustang', 12, 4200, 'Moderate', 190000, 29.1829, 83.9671, '/images/mustang.jpg', ['Upper Mustang Restricted Area Permit', 'Annapurna Conservation Area (ACAP)'], ['desert', 'tibetan-culture', 'restricted']],
]

// Day-by-day stops for every trek: [day, place, sleeping altitude in metres]
const TREK_DAYS = {
  ebc: [
    [1, 'Kathmandu (arrival and permits)', 1400], [2, 'Fly to Lukla – Phakding', 2610], [3, 'Namche Bazaar', 3440],
    [4, 'Namche (acclimatisation)', 3440], [5, 'Tengboche', 3860], [6, 'Dingboche', 4410],
    [7, 'Dingboche (acclimatisation)', 4410], [8, 'Lobuche', 4940], [9, 'Gorak Shep / Everest Base Camp', 5164],
    [10, 'Kala Patthar – Pheriche', 4240], [11, 'Namche Bazaar', 3440], [12, 'Lukla', 2860],
    [13, 'Fly to Kathmandu', 1400], [14, 'Kathmandu (departure)', 1400],
  ],
  annapurna: [
    [1, 'Kathmandu – Besisahar – Jagat', 1300], [2, 'Dharapani', 1860], [3, 'Chame', 2670],
    [4, 'Upper Pisang', 3310], [5, 'Manang via Ghyaru', 3540], [6, 'Manang (acclimatisation)', 3540],
    [7, 'Yak Kharka', 4050], [8, 'Thorong Phedi', 4450], [9, 'Thorong La – Muktinath', 3800],
    [10, 'Jomsom', 2720], [11, 'Tatopani', 1190], [12, 'Ghorepani', 2860],
    [13, 'Poon Hill – Nayapul – Pokhara', 822], [14, 'Pokhara – Kathmandu', 1400],
  ],
  gokyo: [
    [1, 'Fly to Lukla – Phakding', 2610], [2, 'Namche Bazaar', 3440], [3, 'Namche (acclimatisation)', 3440],
    [4, 'Dole', 4040], [5, 'Machhermo', 4470], [6, 'Gokyo', 4790],
    [7, 'Gokyo Ri – Gokyo', 4790], [8, 'Dole', 4040], [9, 'Namche Bazaar', 3440],
    [10, 'Lukla', 2860], [11, 'Fly to Kathmandu', 1400], [12, 'Kathmandu (reserve day)', 1400],
  ],
  langtang: [
    [1, 'Kathmandu – Syabrubesi', 1503], [2, 'Lama Hotel', 2480], [3, 'Langtang Village', 3430],
    [4, 'Kyanjin Gompa', 3870], [5, 'Tserko Ri – Kyanjin Gompa', 3870], [6, 'Lama Hotel', 2480],
    [7, 'Syabrubesi', 1503], [8, 'Drive to Kathmandu', 1400],
  ],
  manaslu: [
    [1, 'Kathmandu – Machha Khola', 870], [2, 'Jagat', 1340], [3, 'Deng', 1860],
    [4, 'Namrung', 2630], [5, 'Lho', 3180], [6, 'Samagaun', 3530],
    [7, 'Samagaun (acclimatisation)', 3530], [8, 'Samdo', 3875], [9, 'Dharamsala (Larkya Phedi)', 4460],
    [10, 'Larkya La – Bimthang', 3720], [11, 'Tilije', 2300], [12, 'Dharapani', 1860],
    [13, 'Besisahar', 760], [14, 'Drive to Kathmandu', 1400], [15, 'Kathmandu (departure)', 1400],
  ],
  mustang: [
    [1, 'Kathmandu – Pokhara', 822], [2, 'Fly to Jomsom – Kagbeni', 2810], [3, 'Chele', 3050],
    [4, 'Syangboche', 3800], [5, 'Ghami', 3520], [6, 'Tsarang', 3560],
    [7, 'Lo Manthang', 3840], [8, 'Lo Manthang (Chhoser caves)', 3840], [9, 'Dhakmar', 3820],
    [10, 'Ghiling', 3570], [11, 'Chhusang – Jomsom', 2720], [12, 'Fly to Pokhara', 822],
  ],
}

// Khumbu rejected the 2023 compulsory-guide rule, so guides are optional there (docs/PLAN.md)
const GUIDE_OPTIONAL_REGIONS = ['Khumbu']

// Tour packages from the landing page: [name, type, days, nights, route, includes, price in rupees, image, status]
const PACKAGES = [
  ['Muktinath Yatra', 'Pilgrimage', 4, 3, 'Pokhara · Jomsom · Muktinath', ['Pokhara–Jomsom flight', 'Jeep to Ranipauwa', 'Hotels and meals', 'Temple guide'], 38500, '/images/muktinath.jpg', 'approved'],
  ['Chitwan Jungle Safari', 'Wildlife', 3, 2, 'Sauraha, Chitwan', ['Jeep safari', 'Canoe ride', 'Tharu cultural show'], 16900, '/images/chitwan.jpg', 'approved'],
  ['Pokhara Lakeside Escape', 'Leisure', 3, 2, 'Phewa Lake · Sarangkot', ['Sunrise at Sarangkot', 'Boating', 'Lakeside hotel'], 14500, '/images/pokhara.jpg', 'approved'],
  ['Lumbini Pilgrimage', 'Pilgrimage', 2, 1, 'Lumbini, Rupandehi', ['Maya Devi Temple', 'Monastic zone tour', 'Hotel stay'], 9800, '/images/lumbini.jpg', 'approved'],
  ['Kathmandu Heritage Tour', 'Heritage', 3, 2, 'Kathmandu · Bhaktapur · Patan', ['Seven UNESCO sites', 'Licensed city guide', 'Entry fees'], 12400, '/images/kathmandu.jpg', 'approved'],
  // Waiting in the admin queue
  ['Bandipur Heritage Stay', 'Heritage', 2, 1, 'Bandipur, Tanahun', ['Heritage walk', 'Newari dinner', 'Hilltop guest house'], 8900, '/images/kathmandu.jpg', 'pending'],
]

// Partner hotels: [name, type, town, district, altitude, features, price per night in rupees, image]
const HOTELS = [
  ['Phewa Lakeside Retreat', 'Resort', 'Pokhara', 'Kaski', 822, ['Infinity pool', 'Lake view', 'Spa'], 9500, '/images/hotel-3.jpg'],
  ['Thamel Courtyard Hotel', 'Boutique Hotel', 'Kathmandu', 'Kathmandu', 1400, ['Garden courtyard', 'Airport pickup', 'Breakfast'], 7200, '/images/hotel-2.jpg'],
  ['Everest Summit View Lodge', 'Mountain Lodge', 'Namche Bazaar', 'Solukhumbu', 3440, ['Everest view', 'Heated rooms', 'Bakery'], 5400, '/images/hotel-1.jpg'],
  ['Sauraha Riverside Resort', 'Jungle Lodge', 'Chitwan', 'Chitwan', 415, ['Safari desk', 'River view', 'Pool'], 6800, '/images/chitwan.jpg'],
  ['Fishtail View Lodge', 'Teahouse', 'Ghandruk', 'Kaski', 1940, ['Mountain view', 'Hot shower', 'Local kitchen'], 3200, '/images/hotel-4.jpg'],
  ['Lumbini Garden Inn', 'Hotel', 'Lumbini', 'Rupandehi', 150, ['Near Maya Devi', 'Bicycle hire', 'Vegetarian menu'], 4600, '/images/lumbini.jpg'],
  ['Jomsom Mountain Lodge', 'Mountain Lodge', 'Jomsom', 'Mustang', 2720, ['Airport pickup', 'Heated rooms', 'Apple garden'], 6100, '/images/mustang.jpg'],
  ['Kyanjin Valley Guest House', 'Teahouse', 'Langtang', 'Rasuwa', 3870, ['Glacier view', 'Yak cheese', 'Wi-Fi'], 2400, '/images/gokyo.jpg'],
]

async function createUser(client, role, fullName, email, password, status) {
  const hash = await bcrypt.hash(password, BCRYPT_ROUNDS)
  const result = await client.query(
    `INSERT INTO users (role, full_name, email, password_hash, status, country)
     VALUES ($1, $2, $3, $4, $5, 'Nepal')
     ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
     RETURNING id`,
    [role, fullName, email, hash, status]
  )
  return result.rows[0].id
}

// Inserts a package for a company unless one with the same name exists
async function ensurePackage(client, companyId, item) {
  const [name, type, days, nights, route, includes, priceRupees, image, status] = item
  const existing = await client.query('SELECT id FROM packages WHERE company_id = $1 AND name = $2', [companyId, name])
  if (existing.rows.length > 0) {
    return
  }
  await client.query(
    `INSERT INTO packages (company_id, name, type, days, nights, route, includes, price_paisa, image, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [companyId, name, type, days, nights, route, includes, priceRupees * 100, image, status]
  )
}

// Inserts a hotel with a standard and a family room unless it already exists
async function ensureHotel(client, companyId, item, status) {
  const [name, type, town, district, altitude, features, priceRupees, image] = item
  const existing = await client.query('SELECT id FROM hotels WHERE company_id = $1 AND name = $2', [companyId, name])
  if (existing.rows.length > 0) {
    return
  }
  const inserted = await client.query(
    `INSERT INTO hotels (company_id, name, type, town, district, altitude_m, features, price_per_night_paisa, image, status, description)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
    [companyId, name, type, town, district, altitude, features, priceRupees * 100, image, status,
      type + ' in ' + town + ', ' + district + ' district, at ' + altitude + ' m.']
  )
  // The family room costs about 60% more, rounded to the nearest Rs 100
  const familyRupees = Math.round((priceRupees * 1.6) / 100) * 100
  await client.query(
    `INSERT INTO rooms (hotel_id, name, capacity, quantity, price_per_night_paisa, features)
     VALUES ($1, 'Standard Twin', 2, 8, $2, ARRAY['Twin beds', 'Private bathroom']),
            ($1, 'Family Room', 4, 3, $3, ARRAY['Two double beds', 'Mountain or garden view'])`,
    [inserted.rows[0].id, priceRupees * 100, familyRupees * 100]
  )
}

function addDaysTo(dateString, days) {
  const date = new Date(dateString + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

// Adds one demo booking with its payment history. Prices come from the database, like the real API.
async function addDemoBooking(client, demo, item) {
  let totalPaisa = 0
  let endDate = item.start
  let trekId = null
  let packageId = null
  let hotelId = null
  let roomId = null

  if (item.type === 'trek') {
    const trek = await client.query(
      `SELECT t.id, t.days, ct.price_paisa FROM treks t
       JOIN company_treks ct ON ct.trek_id = t.id AND ct.company_id = $2 WHERE t.slug = $1`,
      [item.trek, demo.companyId]
    )
    trekId = trek.rows[0].id
    totalPaisa = Number(trek.rows[0].price_paisa) * item.travellers
    endDate = addDaysTo(item.start, trek.rows[0].days - 1)
  } else if (item.type === 'package') {
    const travelPackage = await client.query('SELECT id, days, price_paisa FROM packages WHERE name = $1', [item.package])
    packageId = travelPackage.rows[0].id
    totalPaisa = Number(travelPackage.rows[0].price_paisa) * item.travellers
    endDate = addDaysTo(item.start, travelPackage.rows[0].days - 1)
  } else {
    const room = await client.query(
      `SELECT r.id, r.hotel_id, r.price_per_night_paisa FROM rooms r JOIN hotels h ON h.id = r.hotel_id
       WHERE h.name = $1 AND r.name = $2`,
      [item.hotel, item.room]
    )
    hotelId = room.rows[0].hotel_id
    roomId = room.rows[0].id
    totalPaisa = Number(room.rows[0].price_per_night_paisa) * item.nights
    endDate = addDaysTo(item.start, item.nights)
  }
  const advancePaisa = Math.round(totalPaisa * 0.3)

  let guideId = null
  if (item.withGuide) {
    guideId = demo.guideId
  }

  const booking = await client.query(
    `INSERT INTO bookings (booking_type, traveller_id, company_id, guide_id, trek_id, package_id, hotel_id, room_id,
       start_date, end_date, travellers_count, total_paisa, advance_paisa, status, notes, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16) RETURNING id`,
    [item.type, demo.travellerId, demo.companyId, guideId, trekId, packageId, hotelId, roomId,
      item.start, endDate, item.travellers, totalPaisa, advancePaisa, item.status, item.notes || null, item.created]
  )
  const bookingId = booking.rows[0].id

  // Payment history: each step is one payment_events row, a day apart
  if (item.payment) {
    const finalStatus = item.payment[item.payment.length - 1]
    let transactionId = 'MOCK-TXN-SEED-' + bookingId
    if (finalStatus === 'expired') {
      transactionId = null
    }
    const payment = await client.query(
      `INSERT INTO payments (booking_id, pidx, amount_paisa, status, khalti_transaction_id, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6::timestamptz, $6::timestamptz + interval '1 day' * $7)
       RETURNING id`,
      [bookingId, 'MOCK-SEED-' + bookingId, advancePaisa, finalStatus, transactionId, item.created, item.payment.length]
    )
    const paymentId = payment.rows[0].id
    let fromStatus = null
    let step = 0
    for (const toStatus of item.payment) {
      let actorId = demo.travellerId
      if (toStatus === 'release_pending') {
        actorId = demo.companyUserId
      }
      if (toStatus === 'released') {
        actorId = demo.adminId
      }
      await client.query(
        `INSERT INTO payment_events (payment_id, from_status, to_status, note, actor_id, created_at)
         VALUES ($1, $2, $3, 'Demo history', $4, $5::timestamptz + interval '1 day' * $6)`,
        [paymentId, fromStatus, toStatus, actorId, item.created, step]
      )
      fromStatus = toStatus
      step = step + 1
    }
    if (finalStatus === 'released') {
      const commission = Math.round(advancePaisa * 0.1)
      await client.query(
        `INSERT INTO payouts (payment_id, payee_user_id, amount_paisa, commission_paisa, reference, released_by, released_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7::date + 2)`,
        [paymentId, demo.companyUserId, advancePaisa - commission, commission, 'SY-PAYOUT-' + paymentId, demo.adminId, endDate]
      )
    }
  }

  if (item.review) {
    let targetType = 'company'
    let targetId = demo.companyId
    if (item.type === 'hotel') {
      targetType = 'hotel'
      targetId = hotelId
    }
    await client.query(
      `INSERT INTO reviews (booking_id, author_id, target_type, target_id, rating, comment, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::date + 1)`,
      [bookingId, demo.travellerId, targetType, targetId, item.review[0], item.review[1], endDate]
    )
  }
}

// Thirteen bookings for the demo traveller, covering every booking status and payment state
const DEMO_BOOKINGS = [
  { type: 'trek', trek: 'ebc', travellers: 2, start: '2026-10-03', status: 'completed', created: '2026-07-12', withGuide: true,
    payment: ['initiated', 'paid_held', 'release_pending', 'released'],
    review: [5, 'Excellent organisation from Lukla to Base Camp. The acclimatisation days were respected and our guide checked our oxygen levels every evening.'] },
  { type: 'package', package: 'Muktinath Yatra', travellers: 2, start: '2026-08-14', status: 'completed', created: '2026-07-20',
    payment: ['initiated', 'paid_held', 'release_pending', 'released'],
    review: [4, 'Flights and jeep transfers ran on time and the temple guide was knowledgeable. The hotel in Jomsom was basic but clean.'] },
  { type: 'trek', trek: 'langtang', travellers: 1, start: '2026-09-10', status: 'completed', created: '2026-07-28',
    payment: ['initiated', 'paid_held', 'release_pending', 'released'],
    review: [5, 'A well-paced itinerary with comfortable teahouses. The final price matched the quote exactly.'] },
  { type: 'trek', trek: 'annapurna', travellers: 2, start: '2026-10-20', status: 'completed', created: '2026-08-18', withGuide: true,
    payment: ['initiated', 'paid_held', 'release_pending'],
    review: [4, 'The Thorong La crossing was handled safely with an early start. One transfer in Jomsom was delayed by weather.'] },
  { type: 'hotel', hotel: 'Thamel Courtyard Hotel', room: 'Standard Twin', nights: 2, travellers: 2, start: '2026-10-01', status: 'completed', created: '2026-09-02',
    payment: ['initiated', 'paid_held', 'release_pending'],
    review: [4, 'A quiet courtyard in the middle of Thamel. The airport pickup was punctual.'] },
  { type: 'hotel', hotel: 'Phewa Lakeside Retreat', room: 'Standard Twin', nights: 3, travellers: 2, start: '2026-11-02', status: 'completed', created: '2026-09-15',
    payment: ['initiated', 'paid_held', 'release_pending', 'released'],
    review: [5, 'Outstanding lake views and attentive staff. The spa was a welcome rest after the circuit.'] },
  { type: 'trek', trek: 'gokyo', travellers: 2, start: '2026-12-01', status: 'in_progress', created: '2026-10-10', withGuide: true,
    payment: ['initiated', 'paid_held'] },
  { type: 'package', package: 'Pokhara Lakeside Escape', travellers: 2, start: '2026-11-10', status: 'cancelled', created: '2026-10-22',
    notes: 'Plans changed; cancelled before acceptance.' },
  { type: 'trek', trek: 'manaslu', travellers: 2, start: '2027-03-10', status: 'paid', created: '2026-11-05', withGuide: true,
    payment: ['initiated', 'paid_held'] },
  { type: 'package', package: 'Kathmandu Heritage Tour', travellers: 3, start: '2026-12-20', status: 'rejected', created: '2026-11-12',
    notes: 'Requested dates fall in a fully booked festival week.' },
  { type: 'trek', trek: 'mustang', travellers: 1, start: '2027-04-15', status: 'accepted', created: '2026-11-20',
    payment: ['initiated', 'expired'] },
  { type: 'hotel', hotel: 'Everest Summit View Lodge', room: 'Standard Twin', nights: 2, travellers: 2, start: '2027-03-12', status: 'requested', created: '2026-12-02' },
  { type: 'package', package: 'Chitwan Jungle Safari', travellers: 2, start: '2027-01-20', status: 'requested', created: '2026-12-04' },
]

async function seed() {
  const adminEmail = process.env.ADMIN_EMAIL
  const adminPassword = process.env.ADMIN_PASSWORD
  const demoPassword = process.env.DEMO_PASSWORD
  if (!adminEmail || !adminPassword || !demoPassword) {
    console.error('Set ADMIN_EMAIL, ADMIN_PASSWORD and DEMO_PASSWORD in server/.env first.')
    process.exitCode = 1
    return
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const adminId = await createUser(client, 'admin', 'SubhaYatri Admin', adminEmail, adminPassword, 'active')

    for (const permit of PERMITS) {
      await client.query(
        `INSERT INTO permits (name, fee_foreigner_npr, fee_saarc_npr, fee_npr_per_day, notes)
         VALUES ($1, $2, $3, $4, $5) ON CONFLICT (name) DO NOTHING`,
        [permit.name, permit.foreigner, permit.saarc, permit.nprPerDay, permit.notes]
      )
    }

    for (const trek of TREKS) {
      const [slug, name, region, days, maxAltitude, level, priceRupees, lat, lng, image, permitNames, tags] = trek
      const requiresGuide = !GUIDE_OPTIONAL_REGIONS.includes(region)
      const inserted = await client.query(
        `INSERT INTO treks (slug, name, region, days, max_altitude_m, level, base_price_paisa, latitude, longitude, image, tags, requires_guide)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, requires_guide = EXCLUDED.requires_guide
         RETURNING id`,
        [slug, name, region, days, maxAltitude, level, priceRupees * 100, lat, lng, image, tags, requiresGuide]
      )
      const trekId = inserted.rows[0].id
      for (const permitName of permitNames) {
        await client.query(
          `INSERT INTO trek_permits (trek_id, permit_id)
           SELECT $1, id FROM permits WHERE name = $2
           ON CONFLICT DO NOTHING`,
          [trekId, permitName]
        )
      }
      for (const [dayNo, place, altitude] of TREK_DAYS[slug]) {
        await client.query(
          `INSERT INTO trek_days (trek_id, day_no, place, sleep_altitude_m) VALUES ($1, $2, $3, $4)
           ON CONFLICT (trek_id, day_no) DO UPDATE SET place = EXCLUDED.place, sleep_altitude_m = EXCLUDED.sleep_altitude_m`,
          [trekId, dayNo, place, altitude]
        )
      }
    }

    // Demo company running all three services, so every module has data
    const companyUserId = await createUser(client, 'business', 'Himalayan Path Travels', 'company@subhayatri.test', demoPassword, 'active')
    const company = await client.query(
      `INSERT INTO companies (user_id, name, registration_no, address)
       VALUES ($1, 'Himalayan Path Travels', 'DOT-2081-0442', 'Thamel, Kathmandu')
       ON CONFLICT (user_id) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [companyUserId]
    )
    const companyId = company.rows[0].id
    for (const service of ['trekking', 'tours', 'hotel']) {
      await client.query(
        `INSERT INTO company_services (company_id, service, status, reviewed_at)
         VALUES ($1, $2, 'approved', now()) ON CONFLICT DO NOTHING`,
        [companyId, service]
      )
    }
    await client.query(
      `INSERT INTO company_treks (company_id, trek_id, price_paisa)
       SELECT $1, id, base_price_paisa FROM treks ON CONFLICT DO NOTHING`,
      [companyId]
    )
    for (const item of PACKAGES) {
      await ensurePackage(client, companyId, item)
    }
    for (const item of HOTELS) {
      await ensureHotel(client, companyId, item, 'approved')
    }

    const guideUserId = await createUser(client, 'guide', 'Pemba Sherpa', 'guide@subhayatri.test', demoPassword, 'active')
    await client.query(
      `INSERT INTO guides (user_id, company_id, licence_no, licence_expiry, languages, experience_years, verification_status, bio)
       VALUES ($1, $2, 'TG-04812', '2027-08-31', ARRAY['English', 'Nepali', 'Sherpa'], 9, 'approved',
               'Licensed trekking guide from Khumjung with nine seasons in the Khumbu and Annapurna regions.')
       ON CONFLICT (user_id) DO UPDATE SET company_id = EXCLUDED.company_id, licence_no = EXCLUDED.licence_no,
         licence_expiry = EXCLUDED.licence_expiry, verification_status = 'approved'`,
      [guideUserId, companyId]
    )
    const guide = await client.query('SELECT id FROM guides WHERE user_id = $1', [guideUserId])

    // A guide waiting for licence approval
    const pendingGuideUserId = await createUser(client, 'guide', 'Ang Dorje Lama', 'guide2@subhayatri.test', demoPassword, 'pending')
    await client.query(
      `INSERT INTO guides (user_id, licence_no, licence_expiry, ocr_text, languages, experience_years, verification_status, bio)
       VALUES ($1, 'TG-05377', '2028-03-31',
               'GOVERNMENT OF NEPAL - TREKKING GUIDE LICENCE - Name: ANG DORJE LAMA - Licence No: TG-05377 - Valid Until: 2028-03-31',
               ARRAY['English', 'Nepali', 'Tamang'], 6, 'pending', 'Langtang and Helambu specialist.')
       ON CONFLICT (user_id) DO NOTHING`,
      [pendingGuideUserId]
    )

    // Second company: hotel approved, tours still waiting, and one property in the queue
    const teraiUserId = await createUser(client, 'business', 'Rajesh Chaudhary', 'terai@subhayatri.test', demoPassword, 'active')
    const terai = await client.query(
      `INSERT INTO companies (user_id, name, registration_no, pan_no, address)
       VALUES ($1, 'Terai Wild Tours', 'DOT-2080-1187', '609845221', 'Sauraha, Chitwan')
       ON CONFLICT (user_id) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [teraiUserId]
    )
    const teraiId = terai.rows[0].id
    await client.query(
      `INSERT INTO company_services (company_id, service, status, reviewed_at, reviewed_by)
       VALUES ($1, 'hotel', 'approved', now(), $2) ON CONFLICT DO NOTHING`,
      [teraiId, adminId]
    )
    await client.query(
      `INSERT INTO company_services (company_id, service, status, requested_at)
       VALUES ($1, 'tours', 'pending', now() - interval '2 days') ON CONFLICT DO NOTHING`,
      [teraiId]
    )
    await ensureHotel(client, teraiId,
      ['Bardia Tiger Camp', 'Jungle Lodge', 'Thakurdwara', 'Bardiya', 180, ['Tiger tracking', 'River view', 'Organic farm'], 5800, '/images/chitwan.jpg'],
      'pending')

    const travellerId = await createUser(client, 'traveller', 'Lena Meyer', 'traveller@subhayatri.test', demoPassword, 'active')
    await client.query("UPDATE users SET country = 'Germany' WHERE id = $1", [travellerId])

    // Bookings, payments, reviews and notifications are added only on the first run.
    // Seeded payments use a 'MOCK-SEED-' reference, which marks that the demo set already exists.
    const existingDemo = await client.query("SELECT COUNT(*)::int AS total FROM payments WHERE pidx LIKE 'MOCK-SEED-%'")
    if (existingDemo.rows[0].total === 0) {
      const demo = { travellerId, companyId, companyUserId, guideId: guide.rows[0].id, adminId }
      for (const item of DEMO_BOOKINGS) {
        await addDemoBooking(client, demo, item)
      }

      const notifications = [
        [travellerId, 'Guide Assigned', 'Pemba Sherpa will guide your Gokyo Lakes trek.', '/dashboard/trips'],
        [travellerId, 'Booking Accepted', 'Upper Mustang is accepted. Pay the 30% advance to confirm it.', '/dashboard/trips'],
        [travellerId, 'Advance Payment Received', 'Your Manaslu Circuit advance is held by SubhaYatri until the trip is completed.', '/dashboard/payments'],
        [companyUserId, 'New Booking Request', 'Lena Meyer requested Chitwan Jungle Safari for 20 January.', '/dashboard/bookings'],
        [companyUserId, 'New Booking Request', 'Lena Meyer requested Everest Summit View Lodge for 12 March.', '/dashboard/bookings'],
        [companyUserId, 'Payout Released', 'The advance for Phewa Lakeside Retreat has been released to your account.', '/dashboard/payouts'],
        [guideUserId, 'New Trip Assigned', 'You are guiding Manaslu Circuit from 10 March 2027.', '/dashboard/trips'],
        [adminId, 'Service Request', 'Terai Wild Tours asked to add the tours service.', '/dashboard/approvals'],
        [adminId, 'Licence Awaiting Review', 'Ang Dorje Lama uploaded a guide licence.', '/dashboard/approvals'],
      ]
      for (const [userId, title, body, link] of notifications) {
        await client.query('INSERT INTO notifications (user_id, title, body, link) VALUES ($1, $2, $3, $4)', [userId, title, body, link])
      }
    }

    // Demo chat between the traveller and the company (only once)
    const chatCount = await client.query('SELECT COUNT(*)::int AS total FROM conversations WHERE traveller_id = $1', [travellerId])
    if (chatCount.rows[0].total === 0) {
      const conversation = await client.query(
        'INSERT INTO conversations (traveller_id, partner_id) VALUES ($1, $2) RETURNING id',
        [travellerId, companyUserId]
      )
      const conversationId = conversation.rows[0].id
      const chatMessages = [
        [travellerId, 'Namaste! Is a rest day in Namche included in the Everest Base Camp trek?', 'en', 0],
        [companyUserId, 'Yes. Day 3 is an acclimatisation day in Namche Bazaar, as the altitude rules recommend.', 'en', 1],
        [travellerId, 'Great. Can the guide speak German as well as English?', 'en', 2],
        [companyUserId, 'Pemba speaks English, Nepali and Sherpa. We can add a German-speaking guide for Rs 3,500 per day.', 'en', 3],
      ]
      for (const [senderId, body, language, minutesLater] of chatMessages) {
        await client.query(
          `INSERT INTO messages (conversation_id, sender_id, body, language, created_at)
           VALUES ($1, $2, $3, $4, now() - interval '1 day' + ($5 * interval '7 minutes'))`,
          [conversationId, senderId, body, language, minutesLater]
        )
      }
    }

    await client.query('COMMIT')
    console.log('Seed complete.')
  } catch (error) {
    await client.query('ROLLBACK')
    console.error('Seed failed:', error.message)
    process.exitCode = 1
  } finally {
    client.release()
    await pool.end()
  }
}

seed()
