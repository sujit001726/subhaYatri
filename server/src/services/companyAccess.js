// Guards for business routes.
// requireCompany loads the signed-in user's company; requireService('trekking' | 'tours' | 'hotel')
// also checks that an admin has approved that service, which unlocks its dashboard module.

import { query } from '../db.js'

export const COMPANY_SERVICES = ['trekking', 'tours', 'hotel']

async function loadCompany(userId) {
  const result = await query('SELECT * FROM companies WHERE user_id = $1', [userId])
  if (result.rows.length === 0) {
    return null
  }
  return result.rows[0]
}

export async function requireCompany(request, response, next) {
  if (!request.user) {
    return response.status(401).json({ error: 'Please sign in first.' })
  }
  if (request.user.role !== 'business') {
    return response.status(403).json({ error: 'Only business accounts can use this.' })
  }
  const company = await loadCompany(request.user.id)
  if (!company) {
    return response.status(403).json({ error: 'No company is linked to this account.' })
  }
  request.company = company
  next()
}

export function requireService(service) {
  return async (request, response, next) => {
    if (!request.user) {
      return response.status(401).json({ error: 'Please sign in first.' })
    }
    if (request.user.role !== 'business') {
      return response.status(403).json({ error: 'Only business accounts can use this.' })
    }
    const company = await loadCompany(request.user.id)
    if (!company) {
      return response.status(403).json({ error: 'No company is linked to this account.' })
    }
    const serviceResult = await query(
      'SELECT status FROM company_services WHERE company_id = $1 AND service = $2',
      [company.id, service]
    )
    if (serviceResult.rows.length === 0 || serviceResult.rows[0].status !== 'approved') {
      return response.status(403).json({ error: 'The ' + service + ' service is not approved for your company yet.' })
    }
    request.company = company
    next()
  }
}

// Used by /auth/me: [{ service, status }]
export async function companyServices(companyId) {
  const result = await query(
    'SELECT service, status FROM company_services WHERE company_id = $1 ORDER BY service',
    [companyId]
  )
  const services = []
  for (const row of result.rows) {
    services.push({ service: row.service, status: row.status })
  }
  return services
}
