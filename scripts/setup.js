// One-time project setup: installs packages, creates server/.env, starts the database,
// creates the tables and loads the demo data.
// Run from the project root:  npm run setup        (add --reset to wipe and reload the database)

import { execSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const SERVER = path.join(ROOT, 'server')
const CLIENT = path.join(ROOT, 'client')
const isReset = process.argv.includes('--reset')

function run(command, folder) {
  console.log('\n> ' + command)
  execSync(command, { cwd: folder, stdio: 'inherit' })
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

function createEnvFile() {
  const envPath = path.join(SERVER, '.env')
  if (fs.existsSync(envPath)) {
    console.log('server/.env already exists, keeping it.')
    return
  }
  const example = fs.readFileSync(path.join(SERVER, '.env.example'), 'utf8')
  // Every install gets its own random session secret
  const secret = crypto.randomBytes(48).toString('hex')
  const env = example.replace(/^JWT_SECRET=.*$/m, 'JWT_SECRET=' + secret)
  fs.writeFileSync(envPath, env)
  console.log('Created server/.env from .env.example.')
}

async function waitForDatabase() {
  for (let attempt = 1; attempt <= 30; attempt++) {
    try {
      execSync('docker exec subhayatri-postgres pg_isready -U subhayatri', { stdio: 'ignore' })
      return
    } catch {
      await sleep(1000)
    }
  }
  throw new Error('The database did not start. Is Docker Desktop running?')
}

async function setup() {
  run('npm install', SERVER)
  run('npm install', CLIENT)
  createEnvFile()

  if (isReset) {
    run('docker compose down -v', ROOT)
  }
  run('docker compose up -d', ROOT)
  console.log('\nWaiting for PostgreSQL...')
  await waitForDatabase()

  run('npm run migrate', SERVER)
  run('npm run seed', SERVER)

  console.log('\nSetup complete. Start everything with:  npm run dev')
  console.log('Site: http://localhost:5173   API: http://localhost:4000')
}

setup().catch((error) => {
  console.error('\nSetup failed:', error.message)
  process.exitCode = 1
})
