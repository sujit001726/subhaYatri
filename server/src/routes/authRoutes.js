// Sign up, sign in, sign out and "who am I".
// Travellers are active straight away. Agencies, guides and hotels start as 'pending'
// and appear in the admin approval queue.

import express from 'express'
import bcrypt from 'bcryptjs'
import { query, withTransaction } from '../db.js'
import { startSession, endSession } from '../middleware/auth.js'
import { companyServices } from '../services/companyAccess.js'

const router = express.Router()

const PASSWORD_MIN_LENGTH = 8
const BCRYPT_ROUNDS = 12
const SELF_SIGNUP_ROLES = ['traveller', 'business', 'guide']
const COMPANY_SERVICES = ['trekking', 'tours', 'hotel']

function cleanText(value) {
  if (typeof value !== 'string') {
    return ''
  }
  return value.trim()
}

function publicUser(row) {
  return { id: row.id, role: row.role, fullName: row.full_name, email: row.email, status: row.status }
}

function validateSignup(body) {
  const errors = {}
  if (cleanText(body.fullName).length < 2) {
    errors.fullName = 'Enter your full name.'
  }
  if (!cleanText(body.email).includes('@')) {
    errors.email = 'Enter a valid email address.'
  }
  if (typeof body.password !== 'string' || body.password.length < PASSWORD_MIN_LENGTH) {
    errors.password = 'Use at least ' + PASSWORD_MIN_LENGTH + ' characters.'
  }
  if (!SELF_SIGNUP_ROLES.includes(body.role)) {
    errors.role = 'Choose an account type.'
  }
  if (body.role === 'business') {
    if (cleanText(body.companyName) === '') {
      errors.companyName = 'Enter the registered company name.'
    }
    if (cleanText(body.registrationNo) === '') {
      errors.registrationNo = 'Enter the company registration number.'
    }
    if (!Array.isArray(body.services) || body.services.length === 0) {
      errors.services = 'Choose at least one service you run.'
    } else {
      for (const service of body.services) {
        if (!COMPANY_SERVICES.includes(service)) {
          errors.services = 'Unknown service: ' + service
        }
      }
    }
  }
  return errors
}

router.post('/register', async (request, response) => {
  const body = request.body
  const errors = validateSignup(body)
  if (Object.keys(errors).length > 0) {
    return response.status(400).json({ error: 'Please fix the highlighted fields.', fields: errors })
  }

  const email = cleanText(body.email).toLowerCase()
  const existing = await query('SELECT id FROM users WHERE email = $1', [email])
  if (existing.rows.length > 0) {
    return response.status(409).json({ error: 'An account with this email already exists.', fields: { email: 'Already registered.' } })
  }

  let status = 'pending'
  if (body.role === 'traveller') {
    status = 'active'
  }
  const passwordHash = await bcrypt.hash(body.password, BCRYPT_ROUNDS)

  try {
    const user = await withTransaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO users (role, full_name, email, password_hash, phone, country, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [body.role, cleanText(body.fullName), email, passwordHash, cleanText(body.phone), cleanText(body.country), status]
      )
      const newUser = inserted.rows[0]

      if (body.role === 'business') {
        const company = await client.query(
          'INSERT INTO companies (user_id, name, registration_no, pan_no, address) VALUES ($1, $2, $3, $4, $5) RETURNING id',
          [newUser.id, cleanText(body.companyName), cleanText(body.registrationNo), cleanText(body.panNo), cleanText(body.address)]
        )
        // Each chosen service waits for admin approval before its module unlocks
        for (const service of body.services) {
          await client.query(
            'INSERT INTO company_services (company_id, service) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [company.rows[0].id, service]
          )
        }
      }
      if (body.role === 'guide') {
        await client.query('INSERT INTO guides (user_id) VALUES ($1)', [newUser.id])
      }
      return newUser
    })

    startSession(response, user)
    response.status(201).json({ user: publicUser(user) })
  } catch (error) {
    console.error('Sign-up failed:', error.message)
    response.status(500).json({ error: 'Could not create the account. Please try again.' })
  }
})

router.post('/login', async (request, response) => {
  const email = cleanText(request.body.email).toLowerCase()
  const password = request.body.password

  if (email === '' || typeof password !== 'string') {
    return response.status(400).json({ error: 'Enter your email and password.' })
  }

  const result = await query('SELECT * FROM users WHERE email = $1', [email])
  const user = result.rows[0]

  // Same message for unknown email and wrong password, so emails cannot be guessed
  let isPasswordCorrect = false
  if (user) {
    isPasswordCorrect = await bcrypt.compare(password, user.password_hash)
  }
  if (!isPasswordCorrect) {
    return response.status(401).json({ error: 'Email or password is incorrect.' })
  }
  if (user.status === 'suspended') {
    return response.status(403).json({ error: 'This account is suspended. Contact support.' })
  }

  startSession(response, user)
  response.json({ user: publicUser(user) })
})

// One-click demo sign-in for local testing. Signs in a seeded demo account without a password.
// Only works when DEMO_LOGIN=true in server/.env and never when NODE_ENV is production.
const DEMO_ACCOUNTS = [
  { key: 'admin', label: 'Admin', text: 'Approvals, payments and SOS alerts' },
  { key: 'traveller', label: 'Trekker', text: 'Trips, payments and live trek' },
  { key: 'business', label: 'Agency', text: 'Treks, packages, hotels and payouts' },
  { key: 'guide', label: 'Guide', text: 'Licence check and assigned treks' },
]

function demoEmail(key) {
  if (key === 'admin') {
    return process.env.ADMIN_EMAIL
  }
  if (key === 'business') {
    return 'company@subhayatri.test'
  }
  return key + '@subhayatri.test'
}

function isDemoLoginOn() {
  return process.env.DEMO_LOGIN === 'true' && process.env.NODE_ENV !== 'production'
}

router.get('/demo-accounts', (request, response) => {
  if (!isDemoLoginOn()) {
    return response.json({ accounts: [] })
  }
  response.json({ accounts: DEMO_ACCOUNTS })
})

router.post('/demo-login', async (request, response) => {
  if (!isDemoLoginOn()) {
    return response.status(404).json({ error: 'Demo sign-in is turned off.' })
  }

  let account = null
  for (const item of DEMO_ACCOUNTS) {
    if (item.key === request.body.account) {
      account = item
    }
  }
  if (!account) {
    return response.status(400).json({ error: 'Unknown demo account.' })
  }

  const result = await query('SELECT * FROM users WHERE email = $1', [demoEmail(account.key)])
  const user = result.rows[0]
  if (!user) {
    return response.status(404).json({ error: 'Demo account not found. Run npm run reset-db to load the demo data.' })
  }
  if (user.status === 'suspended') {
    return response.status(403).json({ error: 'This demo account is suspended.' })
  }

  startSession(response, user)
  response.json({ user: publicUser(user) })
})

router.post('/logout', (request, response) => {
  endSession(response)
  response.json({ ok: true })
})

router.get('/me', async (request, response) => {
  if (!request.user) {
    return response.json({ user: null })
  }
  const result = await query('SELECT * FROM users WHERE id = $1', [request.user.id])
  if (result.rows.length === 0) {
    endSession(response)
    return response.json({ user: null })
  }
  const user = publicUser(result.rows[0])

  // Business users also get their company and which services are approved
  if (user.role === 'business') {
    const company = await query('SELECT id, name FROM companies WHERE user_id = $1', [user.id])
    if (company.rows.length > 0) {
      const services = await companyServices(company.rows[0].id)
      user.company = { id: company.rows[0].id, name: company.rows[0].name, services }
    }
  }
  // Guides also get their licence verification status
  if (user.role === 'guide') {
    const guide = await query('SELECT id, verification_status FROM guides WHERE user_id = $1', [user.id])
    if (guide.rows.length > 0) {
      user.guide = { id: guide.rows[0].id, verificationStatus: guide.rows[0].verification_status }
    }
  }
  response.json({ user })
})

export default router
