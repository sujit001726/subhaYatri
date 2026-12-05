// Chat translation through the Google Cloud Translation v2 REST API.
// Works only when GOOGLE_TRANSLATE_API_KEY is set; otherwise every call returns null.
// Google is used because it supports Nepali (ne) and Chinese (zh-CN).

const TRANSLATE_URL = 'https://translation.googleapis.com/language/translate/v2'
const TIMEOUT_MS = 5000
export const CHAT_LANGUAGES = ['en', 'ne', 'zh-CN']

// Best guess of a person's reading language from their country
export function languageForCountry(country) {
  const name = (country || '').trim().toLowerCase()
  if (name === 'nepal' || name === 'np') {
    return 'ne'
  }
  if (name === 'china' || name === 'cn' || name === 'hong kong' || name === 'taiwan') {
    return 'zh-CN'
  }
  return 'en'
}

// Returns the translated text, or null when there is no key or the request fails
export async function translateText(text, targetLanguage, sourceLanguage) {
  const apiKey = process.env.GOOGLE_TRANSLATE_API_KEY
  if (!apiKey) {
    return null
  }
  if (sourceLanguage && sourceLanguage === targetLanguage) {
    return null
  }

  const requestBody = { q: text, target: targetLanguage, format: 'text' }
  if (sourceLanguage) {
    requestBody.source = sourceLanguage
  }

  try {
    const response = await fetch(TRANSLATE_URL + '?key=' + encodeURIComponent(apiKey), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) {
      return null
    }
    const data = await response.json()
    const translation = data.data.translations[0]
    // Google detected the same language: nothing to translate
    if (translation.detectedSourceLanguage && translation.detectedSourceLanguage === targetLanguage) {
      return null
    }
    return translation.translatedText
  } catch {
    return null
  }
}
