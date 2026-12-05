// Session and security middleware.
// The session is a signed JWT in an HttpOnly cookie. A separate readable CSRF cookie must be
// echoed back in the x-csrf-token header on every request that changes data (double-submit check).

import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { query } from '../db.js'

const SESSION_COOKIE = 'sy_session'
const CSRF_COOKIE = 'sy_csrf'
const SESSION_DAYS = 7
const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS']

function cookieOptions(isHttpOnly) {
  return {
    httpOnly: isHttpOnly,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
    path: '/',
  }
}

export function startSession(response, user) {
  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: SESSION_DAYS + 'd' })
  response.cookie(SESSION_COOKIE, token, cookieOptions(true))
}

export function endSession(response) {
  response.clearCookie(SESSION_COOKIE, { path: '/' })
}

// Gives every visitor a CSRF token cookie the front end can read
export function issueCsrfToken(request, response, next) {
  if (!request.cookies[CSRF_COOKIE]) {
    const token = crypto.randomBytes(24).toString('hex')
    response.cookie(CSRF_COOKIE, token, cookieOptions(false))
  }
  next()
}

export function checkCsrf(request, response, next) {
  if (SAFE_METHODS.includes(request.method)) {
    return next()
  }
  const cookieToken = request.cookies[CSRF_COOKIE]
  const headerToken = request.get('x-csrf-token')
  if (!cookieToken || cookieToken !== headerToken) {
    return response.status(403).json({ error: 'Security check failed. Refresh the page and try again.' })
  }
  next()
}

// Reads the session cookie (if any) and puts { id, role } on request.user.
// The account is re-checked on every request, so a suspended or deleted user is signed out at once.
export async function readSession(request, response, next) {
  const token = request.cookies[SESSION_COOKIE]
  if (!token) {
    return next()
  }

  let session
  try {
    session = jwt.verify(token, process.env.JWT_SECRET)
  } catch {
    endSession(response)
    return next()
  }

  try {
    const result = await query('SELECT role, status FROM users WHERE id = $1', [session.id])
    const account = result.rows[0]
    if (!account || account.status === 'suspended') {
      endSession(response)
      return next()
    }
    request.user = { id: session.id, role: account.role }
  } catch (error) {
    console.error('Session check failed:', error.message)
  }
  next()
}

export function requireLogin(request, response, next) {
  if (!request.user) {
    return response.status(401).json({ error: 'Please sign in first.' })
  }
  next()
}

// Usage: requireRole('admin') or requireRole('agency', 'guide')
export function requireRole(...allowedRoles) {
  return (request, response, next) => {
    if (!request.user) {
      return response.status(401).json({ error: 'Please sign in first.' })
    }
    if (!allowedRoles.includes(request.user.role)) {
      return response.status(403).json({ error: 'You do not have access to this.' })
    }
    next()
  }
}
