// PostgreSQL connection pool shared by the whole server.
// Always use parameters ($1, $2) in queries, never string concatenation.

import pg from 'pg'
import 'dotenv/config'

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })

pool.on('error', (error) => {
  console.error('Unexpected database error:', error.message)
})

export function query(text, params) {
  return pool.query(text, params)
}

// Runs several queries in one transaction; rolls back if any of them fails
export async function withTransaction(work) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
