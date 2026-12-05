// Starts the API (port 4000) and the website (port 5173) together.
// Press Ctrl+C once to stop both.

import { spawn } from 'node:child_process'
import path from 'node:path'

const ROOT = process.cwd()
const isWindows = process.platform === 'win32'
const npmCommand = isWindows ? 'npm.cmd' : 'npm'

function start(name, folder) {
  const child = spawn(npmCommand, ['run', 'dev'], { cwd: path.join(ROOT, folder), stdio: 'inherit', shell: isWindows })
  child.on('exit', (code) => console.log(name + ' stopped (code ' + code + ')'))
  return child
}

const api = start('API', 'server')
const site = start('Website', 'client')

process.on('SIGINT', () => {
  api.kill()
  site.kill()
  process.exit(0)
})
