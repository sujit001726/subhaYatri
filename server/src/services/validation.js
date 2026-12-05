// Small input helpers shared by the core routes.
// Every route reads request bodies and query strings through these, so bad input
// turns into a clear 400 message instead of a database error.

export function cleanText(value) {
  if (typeof value !== 'string') {
    return ''
  }
  return value.trim()
}

// Returns a whole number, or null when the value is missing or not a whole number
export function toInteger(value) {
  if (value === undefined || value === null || value === '') {
    return null
  }
  const number = Number(value)
  if (!Number.isInteger(number)) {
    return null
  }
  return number
}

export function isPositiveInteger(value) {
  const number = toInteger(value)
  return number !== null && number > 0
}

// Accepts 'YYYY-MM-DD' only and checks that it is a real calendar date
export function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }
  const date = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function todayString() {
  return new Date().toISOString().slice(0, 10)
}

export function addDays(dateString, days) {
  const date = new Date(dateString + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function daysBetween(startDate, endDate) {
  const start = new Date(startDate + 'T00:00:00Z')
  const end = new Date(endDate + 'T00:00:00Z')
  return Math.round((end - start) / (24 * 60 * 60 * 1000))
}

// Turns a pg DATE value into 'YYYY-MM-DD' (pg returns DATE as a local Date object)
export function formatDate(value) {
  if (!value) {
    return null
  }
  if (typeof value === 'string') {
    return value.slice(0, 10)
  }
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return year + '-' + month + '-' + day
}

// Keeps only non-empty strings from an array (used for tags, features, includes)
export function cleanTextList(value) {
  const list = []
  if (!Array.isArray(value)) {
    return list
  }
  for (const item of value) {
    const text = cleanText(item)
    if (text !== '') {
      list.push(text)
    }
  }
  return list
}

export function sendFieldErrors(response, fields) {
  return response.status(400).json({ error: 'Please fix the highlighted fields.', fields })
}
