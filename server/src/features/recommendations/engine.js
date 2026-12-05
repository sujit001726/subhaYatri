// Hybrid trek recommender.
// score = ALPHA × content score + (1 − ALPHA) × collaborative score
//  - Content score: cosine similarity between each trek's feature vector and the user's profile
//    (the weighted average of the treks they interacted with).
//  - Collaborative score: item-based; cosine similarity between treks over the user × trek matrix.
//  - ALPHA is 1 for users with fewer than 3 interactions (content only), otherwise 0.6.

export const INTERACTION_WEIGHTS = { view: 1, save: 3, book: 5 }
const MIN_INTERACTIONS_FOR_CF = 3
const ALPHA_WITH_HISTORY = 0.6
const TAG_WEIGHT = 0.5
const LEVEL_VALUES = { Easy: 0, Moderate: 0.5, Challenging: 1 }

export function cosineSimilarity(first, second) {
  let dot = 0
  let firstLength = 0
  let secondLength = 0
  for (let index = 0; index < first.length; index++) {
    dot = dot + first[index] * second[index]
    firstLength = firstLength + first[index] * first[index]
    secondLength = secondLength + second[index] * second[index]
  }
  if (firstLength === 0 || secondLength === 0) {
    return 0
  }
  return dot / (Math.sqrt(firstLength) * Math.sqrt(secondLength))
}

// Scales a value to 0..1 using the smallest and largest values in the catalogue
function normalise(value, smallest, largest) {
  if (largest === smallest) {
    return 0.5
  }
  return (value - smallest) / (largest - smallest)
}

// Builds a feature vector for every trek: region one-hot, level, altitude, days, price, tags
export function buildFeatureVectors(treks) {
  const regions = []
  const tags = []
  for (const trek of treks) {
    if (!regions.includes(trek.region)) {
      regions.push(trek.region)
    }
    for (const tag of trek.tags) {
      if (!tags.includes(tag)) {
        tags.push(tag)
      }
    }
  }

  const altitudes = treks.map((trek) => trek.max_altitude_m)
  const dayCounts = treks.map((trek) => trek.days)
  const prices = treks.map((trek) => Number(trek.base_price_paisa))

  const vectors = new Map()
  for (const trek of treks) {
    const vector = []
    for (const region of regions) {
      vector.push(trek.region === region ? 1 : 0)
    }
    vector.push(LEVEL_VALUES[trek.level] ?? 0.5)
    vector.push(normalise(trek.max_altitude_m, Math.min(...altitudes), Math.max(...altitudes)))
    vector.push(normalise(trek.days, Math.min(...dayCounts), Math.max(...dayCounts)))
    vector.push(normalise(Number(trek.base_price_paisa), Math.min(...prices), Math.max(...prices)))
    for (const tag of tags) {
      vector.push(trek.tags.includes(tag) ? TAG_WEIGHT : 0)
    }
    vectors.set(trek.id, vector)
  }
  return vectors
}

// ratings: Map userId -> Map trekId -> weight
// Returns a function similarity(trekA, trekB) over the columns of the user × trek matrix
export function buildItemSimilarity(ratings, trekIds) {
  const userIds = Array.from(ratings.keys())
  const columns = new Map()
  for (const trekId of trekIds) {
    const column = []
    for (const userId of userIds) {
      column.push(ratings.get(userId).get(trekId) || 0)
    }
    columns.set(trekId, column)
  }
  return function similarity(firstTrekId, secondTrekId) {
    return cosineSimilarity(columns.get(firstTrekId), columns.get(secondTrekId))
  }
}

// Main entry. `userRatings` is this user's Map trekId -> { weight, kind }.
// Returns [{ trekId, score, reason }] for treks the user has not interacted with, best first.
export function recommendForUser(treks, ratings, userRatings, interactionCount) {
  const vectors = buildFeatureVectors(treks)
  const trekIds = treks.map((trek) => trek.id)
  const itemSimilarity = buildItemSimilarity(ratings, trekIds)
  const trekNames = new Map(treks.map((trek) => [trek.id, trek.name]))

  // User profile: weighted average of the feature vectors they touched
  const vectorLength = vectors.get(trekIds[0]).length
  const profile = new Array(vectorLength).fill(0)
  for (const [trekId, rating] of userRatings) {
    const vector = vectors.get(trekId)
    if (!vector) {
      continue
    }
    for (let index = 0; index < vectorLength; index++) {
      profile[index] = profile[index] + vector[index] * rating.weight
    }
  }

  let alpha = 1
  if (interactionCount >= MIN_INTERACTIONS_FOR_CF) {
    alpha = ALPHA_WITH_HISTORY
  }

  // Largest weight the user gave, used to scale the CF score to 0..1
  let maxWeight = 0
  for (const rating of userRatings.values()) {
    maxWeight = Math.max(maxWeight, rating.weight)
  }

  const results = []
  for (const trek of treks) {
    if (userRatings.has(trek.id)) {
      continue
    }

    const contentScore = cosineSimilarity(vectors.get(trek.id), profile)

    // Item-based CF: weighted average of the user's ratings, weighted by item similarity
    let weightedSum = 0
    let similaritySum = 0
    for (const [ratedTrekId, rating] of userRatings) {
      const similarity = itemSimilarity(trek.id, ratedTrekId)
      weightedSum = weightedSum + similarity * rating.weight
      similaritySum = similaritySum + Math.abs(similarity)
    }
    let collaborativeScore = 0
    if (similaritySum > 0 && maxWeight > 0) {
      collaborativeScore = weightedSum / similaritySum / maxWeight
    }

    const score = alpha * contentScore + (1 - alpha) * collaborativeScore

    // Reason: the rated trek most like this one
    let bestTrekId = null
    let bestSimilarity = -1
    let reasonFromCf = false
    for (const [ratedTrekId] of userRatings) {
      const contentSimilarity = cosineSimilarity(vectors.get(trek.id), vectors.get(ratedTrekId))
      if (contentSimilarity > bestSimilarity) {
        bestSimilarity = contentSimilarity
        bestTrekId = ratedTrekId
        reasonFromCf = false
      }
      if (alpha < 1) {
        const cfSimilarity = itemSimilarity(trek.id, ratedTrekId)
        if (cfSimilarity > bestSimilarity) {
          bestSimilarity = cfSimilarity
          bestTrekId = ratedTrekId
          reasonFromCf = true
        }
      }
    }

    let reason = 'Matches the treks you have explored'
    if (bestTrekId !== null) {
      const name = trekNames.get(bestTrekId)
      const kind = userRatings.get(bestTrekId).kind
      if (reasonFromCf) {
        reason = 'Travellers who liked ' + name + ' also chose this'
      } else if (kind === 'book') {
        reason = 'Similar to ' + name + ' you booked'
      } else if (kind === 'save') {
        reason = 'Similar to ' + name + ' you saved'
      } else {
        reason = 'Similar to ' + name + ' you viewed'
      }
    }

    results.push({ trekId: trek.id, score: Math.round(score * 1000) / 1000, reason })
  }

  results.sort((first, second) => second.score - first.score)
  return results
}
