// Small wrapper around fetch for the SubhaYatri API.
// Sends cookies, adds the CSRF header on requests that change data,
// and throws an Error with the server's friendly message (plus field errors) when a request fails.

function readCookie(name) {
  const parts = document.cookie.split('; ')
  for (const part of parts) {
    const [key, value] = part.split('=')
    if (key === name) {
      return decodeURIComponent(value)
    }
  }
  return ''
}

export async function api(path, options = {}) {
  const method = options.method || 'GET'
  const headers = {}
  let body = options.body

  // FormData (file uploads) sets its own content type
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(body)
  }
  if (method !== 'GET') {
    headers['x-csrf-token'] = readCookie('sy_csrf')
  }

  let response
  try {
    response = await fetch('/api' + path, { method, headers, body, credentials: 'include' })
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.')
  }

  let data = {}
  try {
    data = await response.json()
  } catch {
    data = {}
  }

  if (!response.ok) {
    const error = new Error(data.error || 'Something went wrong. Please try again.')
    error.status = response.status
    error.fields = data.fields || {}
    throw error
  }
  return data
}

// Formats paisa as Nepali rupees, for example 13500000 -> "Rs 1,35,000"
export function formatRupees(paisa) {
  const rupees = Math.round(Number(paisa || 0) / 100)
  return 'Rs ' + rupees.toLocaleString('en-IN')
}
