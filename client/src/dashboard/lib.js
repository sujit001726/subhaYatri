// Small helpers shared by every dashboard page.
// useApiData loads one API path with loading / error state, and the readers below
// accept both camelCase and snake_case fields so pages keep working while the API settles.

import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'

// Reads item.someName, falling back to item.some_name
export function field(item, name) {
  if (!item) {
    return undefined
  }
  if (item[name] !== undefined) {
    return item[name]
  }
  const snakeName = name.replace(/[A-Z]/g, (letter) => '_' + letter.toLowerCase())
  return item[snakeName]
}

// Returns the first value that is not empty, for example firstOf(booking, ['trekName', 'packageName'])
export function firstOf(item, names) {
  for (const name of names) {
    const value = field(item, name)
    if (value !== undefined && value !== null && value !== '') {
      return value
    }
  }
  return undefined
}

// Finds the list inside a response: data.bookings, a bare array, or the first array value
export function listFrom(data, key) {
  if (!data) {
    return []
  }
  if (Array.isArray(data)) {
    return data
  }
  if (Array.isArray(data[key])) {
    return data[key]
  }
  for (const value of Object.values(data)) {
    if (Array.isArray(value)) {
      return value
    }
  }
  return []
}

// Loads an API path. Keeps the old data while reloading so the screen does not flash.
export function useApiData(path) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [isLoading, setIsLoading] = useState(Boolean(path))
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!path) {
      setIsLoading(false)
      return
    }
    let isCancelled = false
    setIsLoading(true)
    setError(null)

    api(path)
      .then((result) => {
        if (!isCancelled) {
          setData(result)
        }
      })
      .catch((requestError) => {
        if (!isCancelled) {
          setError(requestError)
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoading(false)
        }
      })

    return () => {
      isCancelled = true
    }
  }, [path, version])

  function reload() {
    setVersion((current) => current + 1)
  }

  return { data, error, isLoading, reload }
}

const DATE_FORMAT = { day: 'numeric', month: 'short', year: 'numeric' }
const DATE_TIME_FORMAT = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }

export function formatDate(value) {
  if (!value) {
    return '—'
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }
  return date.toLocaleDateString('en-GB', DATE_FORMAT)
}

export function formatDateTime(value) {
  if (!value) {
    return '—'
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }
  return date.toLocaleString('en-GB', DATE_TIME_FORMAT)
}

// "in_progress" -> "In Progress"
export function statusLabel(status) {
  if (!status) {
    return 'Unknown'
  }
  const words = String(status).split('_')
  const result = []
  for (const word of words) {
    result.push(word.charAt(0).toUpperCase() + word.slice(1))
  }
  return result.join(' ')
}

// Form inputs hold rupees; the API wants integer paisa
export function rupeesToPaisa(rupees) {
  const number = Number(rupees)
  if (Number.isNaN(number)) {
    return 0
  }
  return Math.round(number * 100)
}

export function paisaToRupees(paisa) {
  return Math.round(Number(paisa || 0) / 100)
}

// Name of what was booked: trek, package or hotel
export function bookingTitle(booking) {
  const title = firstOf(booking, ['title', 'trekName', 'packageName', 'hotelName', 'name'])
  if (title) {
    return title
  }
  return 'Booking #' + booking.id
}

export function bookingType(booking) {
  const type = firstOf(booking, ['type', 'bookingType'])
  if (type) {
    return statusLabel(type)
  }
  return 'Booking'
}

// Groups dated items into the last six months for the small bar charts
export function countByMonth(items, dateField) {
  const months = []
  const today = new Date()
  for (let offset = 5; offset >= 0; offset--) {
    const date = new Date(today.getFullYear(), today.getMonth() - offset, 1)
    months.push({
      key: date.getFullYear() + '-' + date.getMonth(),
      label: date.toLocaleDateString('en-GB', { month: 'short' }),
      value: 0,
    })
  }
  for (const item of items) {
    const date = new Date(field(item, dateField))
    if (Number.isNaN(date.getTime())) {
      continue
    }
    const key = date.getFullYear() + '-' + date.getMonth()
    for (const month of months) {
      if (month.key === key) {
        month.value += 1
      }
    }
  }
  return months
}

// Turns an error from api() into a short message for toasts
export function errorMessage(error) {
  if (error && error.message) {
    return error.message
  }
  return 'Something went wrong. Please try again.'
}
