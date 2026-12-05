// Runs every .sql file in db/migrations once, in file-name order.
// Applied files are remembered in the schema_migrations table.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import "dotenv/config"
import { pool } from '../src/db.js'

const migrationsFolder = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations')

async function migrate() {
  await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT now())')

  const appliedResult = await pool.query('SELECT name FROM schema_migrations')
  const appliedNames = []
  for (const row of appliedResult.rows) {
    appliedNames.push(row.name)
  }

  const files = fs.readdirSync(migrationsFolder).filter((name) => name.endsWith('.sql')).sort()

  for (const file of files) {
    if (appliedNames.includes(file)) {
      continue
    }
    const sql = fs.readFileSync(path.join(migrationsFolder, file), 'utf8')
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(sql)
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file])
      await client.query('COMMIT')
      console.log('Applied', file)
    } catch (error) {
      await client.query('ROLLBACK')
      console.error('Failed on', file, '-', error.message)
      process.exitCode = 1
      break
    } finally {
      client.release()
    }
  }

  await pool.end()
}

migrate()
