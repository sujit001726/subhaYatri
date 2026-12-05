// Licence expiry job: runs at start-up and then every 12 hours.
// Approved guides whose licence expiry date has passed become 'expired' and get a notification.

import { withTransaction } from '../../db.js'
import { createNotification } from '../shared.js'

const RUN_EVERY_MS = 12 * 60 * 60 * 1000

export async function expireOldLicences() {
  return withTransaction(async (client) => {
    const result = await client.query(
      `UPDATE guides SET verification_status = 'expired'
        WHERE verification_status = 'approved'
          AND licence_expiry IS NOT NULL
          AND licence_expiry < (now() AT TIME ZONE 'Asia/Kathmandu')::date
        RETURNING user_id, licence_expiry`
    )
    for (const row of result.rows) {
      await createNotification(
        client,
        row.user_id,
        'Guide Licence Expired',
        'Upload your renewed licence so you can be assigned to treks again.',
        '/dashboard'
      )
    }
    return result.rows.length
  })
}

async function runSafely() {
  try {
    const expiredCount = await expireOldLicences()
    if (expiredCount > 0) {
      console.log('Licence check: ' + expiredCount + ' licence(s) marked as expired.')
    }
  } catch (error) {
    console.error('Licence expiry check failed:', error.message)
  }
}

export function startLicenceExpiryJob() {
  runSafely()
  const timer = setInterval(runSafely, RUN_EVERY_MS)
  // Do not keep the process alive just for this timer
  timer.unref()
}
