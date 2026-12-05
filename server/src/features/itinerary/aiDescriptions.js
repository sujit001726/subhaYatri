// Optional: asks Claude to write one short description per day of an itinerary.
// It only writes words. Prices, permits and altitude rules always come from the rule engine.
// Without ANTHROPIC_API_KEY, or on any error, it returns null and the catalogue text is used.

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages'
const MODEL = 'claude-haiku-5-5'
const TIMEOUT_MS = 10000

export async function writeDayDescriptions(trekName, days) {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    return null
  }

  const dayLines = []
  for (const day of days) {
    dayLines.push('Day ' + day.dayNo + ': ' + day.place + ', sleeping at ' + day.sleepAltitude + ' m')
  }

  const prompt =
    'Write one short, factual description (max 30 words) for each day of the ' + trekName + ' trek in Nepal. ' +
    'Do not mention prices, permits or fees. Reply with only a JSON array of strings, one per day, in order.\n\n' +
    dayLines.join('\n')

  try {
    const response = await fetch(ANTHROPIC_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1500,
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) {
      return null
    }

    const data = await response.json()
    let text = ''
    for (const block of data.content || []) {
      if (block.type === 'text') {
        text = text + block.text
      }
    }

    // Take the JSON array out of the reply, even if the model added words around it
    const start = text.indexOf('[')
    const end = text.lastIndexOf(']')
    if (start === -1 || end === -1) {
      return null
    }
    const descriptions = JSON.parse(text.slice(start, end + 1))
    if (!Array.isArray(descriptions) || descriptions.length !== days.length) {
      return null
    }
    for (const description of descriptions) {
      if (typeof description !== 'string') {
        return null
      }
    }
    return descriptions
  } catch {
    return null
  }
}
