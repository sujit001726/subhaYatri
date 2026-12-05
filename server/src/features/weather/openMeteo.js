// Open-Meteo forecast client (free, no API key; data CC BY 4.0, attribution required).
// Each point (latitude, longitude, elevation) is cached in memory for one hour.

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast'
const CACHE_MS = 60 * 60 * 1000
const TIMEOUT_MS = 8000
export const FORECAST_DAYS = 16
export const ATTRIBUTION = 'Weather data by Open-Meteo.com (CC BY 4.0)'

const DAILY_FIELDS = [
  'temperature_2m_max',
  'temperature_2m_min',
  'precipitation_sum',
  'snowfall_sum',
  'wind_speed_10m_max',
  'weather_code',
]

const cache = new Map()

// Returns { 'YYYY-MM-DD': { tempMax, tempMin, precipitation, snowfall, wind, code } }
// Throws when Open-Meteo cannot be reached.
export async function getPointForecast(latitude, longitude, elevation) {
  const cacheKey = latitude.toFixed(3) + ',' + longitude.toFixed(3) + ',' + elevation
  const cached = cache.get(cacheKey)
  if (cached && Date.now() - cached.savedAt < CACHE_MS) {
    return cached.byDate
  }

  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    elevation: String(elevation),
    daily: DAILY_FIELDS.join(','),
    timezone: 'Asia/Kathmandu',
    forecast_days: String(FORECAST_DAYS),
  })

  const response = await fetch(FORECAST_URL + '?' + params.toString(), {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!response.ok) {
    throw new Error('Open-Meteo answered with status ' + response.status)
  }
  const data = await response.json()
  const daily = data.daily
  if (!daily || !Array.isArray(daily.time)) {
    throw new Error('Open-Meteo sent an unexpected reply')
  }

  const byDate = {}
  for (let index = 0; index < daily.time.length; index++) {
    byDate[daily.time[index]] = {
      tempMax: daily.temperature_2m_max[index],
      tempMin: daily.temperature_2m_min[index],
      precipitation: daily.precipitation_sum[index],
      snowfall: daily.snowfall_sum[index],
      wind: daily.wind_speed_10m_max[index],
      code: daily.weather_code[index],
    }
  }

  cache.set(cacheKey, { savedAt: Date.now(), byDate })
  return byDate
}
