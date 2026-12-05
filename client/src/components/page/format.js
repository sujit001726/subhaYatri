// Small formatting and date helpers shared by the public pages.
// Money from the API is in paisa unless the field name ends in "Npr" (plain rupees).

export function formatNpr(rupees) {
  return 'Rs ' + Math.round(Number(rupees || 0)).toLocaleString('en-IN')
}

export function formatMetres(metres) {
  if (metres === null || metres === undefined || metres === '') {
    return '—'
  }
  return Number(metres).toLocaleString('en-IN') + ' m'
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// "2026-12-06" or a Date -> "6 Dec 2026"
export function formatDate(value) {
  if (!value) {
    return ''
  }
  let date = value
  if (typeof value === 'string') {
    date = new Date(value.length === 10 ? value + 'T00:00:00' : value)
  }
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return date.getDate() + ' ' + SHORT_MONTHS[date.getMonth()] + ' ' + date.getFullYear()
}

export function formatDateTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return formatDate(date) + ', ' + hours + ':' + minutes
}

// Date -> "2026-12-06" using local time (what the API expects)
export function toIsoDate(date) {
  if (!date) {
    return ''
  }
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return date.getFullYear() + '-' + month + '-' + day
}

export function addDays(date, days) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  copy.setDate(copy.getDate() + days)
  return copy
}

export function nightsBetween(start, end) {
  if (!start || !end) {
    return 0
  }
  const DAY_MS = 24 * 60 * 60 * 1000
  return Math.round((end.getTime() - start.getTime()) / DAY_MS)
}

// Only allow simple in-site paths after login (blocks "//evil.com" style redirects)
export function safeNextPath(value) {
  if (!value || !value.startsWith('/') || value.startsWith('//')) {
    return ''
  }
  return value
}
