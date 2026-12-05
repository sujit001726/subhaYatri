// Rule engine for the itinerary generator: altitude checks, rest days, permit fees and guide rules.
// Altitude rules follow the Wilderness Medical Society guidance (2024): above 3,000 m, sleeping
// altitude should rise no more than 500 m per night, with one rest day for every 1,000 m gained.

export const ALTITUDE_THRESHOLD_M = 3000
export const MAX_NIGHTLY_GAIN_M = 500
export const REST_DAY_EVERY_GAIN_M = 1000
const VAT_RATE = 0.13
const RESTRICTED_FIRST_WEEK_DAYS = 7

function formatMetres(value) {
  return value.toLocaleString('en-IN') + ' m'
}

// Checks each night against the altitude rules.
// `days` is a list of { dayNo, place, sleepAltitude }.
// Returns the days with gain and warning added, all warnings, and the day indexes
// where a rest day should be inserted (a rest night at the place of the day before).
export function checkAltitude(days) {
  const checkedDays = []
  const warnings = []
  const restDayIndexes = []
  let gainSinceRest = 0

  for (let index = 0; index < days.length; index++) {
    const day = days[index]
    const checkedDay = { ...day, gain: 0 }

    if (index > 0) {
      const previous = days[index - 1]
      checkedDay.gain = day.sleepAltitude - previous.sleepAltitude

      // A rest day or a descent resets the counter
      if (checkedDay.gain <= 0) {
        gainSinceRest = 0
      }

      if (day.sleepAltitude > ALTITUDE_THRESHOLD_M && checkedDay.gain > 0) {
        // Only the part of the climb above 3,000 m counts
        const startAltitude = Math.max(previous.sleepAltitude, ALTITUDE_THRESHOLD_M)
        const gainAboveThreshold = day.sleepAltitude - startAltitude
        const dayMessages = []
        let needsRestDay = false

        // WMS: a climb over 500 m is acceptable when a rest night comes just before it
        let previousWasRest = false
        if (index >= 2 && days[index - 2].sleepAltitude >= previous.sleepAltitude) {
          previousWasRest = true
        }

        if (gainAboveThreshold > MAX_NIGHTLY_GAIN_M && !previousWasRest) {
          dayMessages.push(
            'Sleeping altitude rises ' + formatMetres(gainAboveThreshold) + ' above 3,000 m (to ' +
            formatMetres(day.sleepAltitude) + '). The recommended limit is 500 m per night.'
          )
          needsRestDay = true
        }

        gainSinceRest = gainSinceRest + gainAboveThreshold
        if (gainSinceRest > REST_DAY_EVERY_GAIN_M) {
          dayMessages.push(
            'About ' + formatMetres(gainSinceRest) + ' has been gained above 3,000 m since the last rest day. ' +
            'Plan one rest day for every 1,000 m gained.'
          )
          needsRestDay = true
          // Assume the suggested rest day is taken, so only today's climb remains
          gainSinceRest = gainAboveThreshold
        }

        if (needsRestDay) {
          const suggestion = 'Add a rest day at ' + previous.place + ' before Day ' + day.dayNo + '.'
          checkedDay.warning = dayMessages.join(' ') + ' ' + suggestion
          warnings.push('Day ' + day.dayNo + ': ' + checkedDay.warning)
          restDayIndexes.push(index)
        }
      }
    }

    checkedDays.push(checkedDay)
  }

  return { days: checkedDays, warnings, restDayIndexes }
}

// Adds `extraDays` to the plan: first as rest days where the altitude check asks for them,
// then as a spare day before the last day (useful for weather and flight delays).
export function addExtraDays(days, extraDays) {
  let planDays = []
  for (const day of days) {
    planDays.push({ ...day })
  }

  let remaining = extraDays
  const firstCheck = checkAltitude(planDays)
  const insertBefore = []
  for (const index of firstCheck.restDayIndexes) {
    if (remaining > 0) {
      insertBefore.push(index)
      remaining = remaining - 1
    }
  }

  // Insert from the back so earlier indexes stay correct
  insertBefore.sort((first, second) => second - first)
  for (const index of insertBefore) {
    const previous = planDays[index - 1]
    const restDay = {
      place: previous.place + ' (rest day)',
      sleepAltitude: previous.sleepAltitude,
      description: 'Rest and acclimatisation day. Take a short hike higher, then sleep at the same altitude.',
      isAddedDay: true,
    }
    planDays.splice(index, 0, restDay)
  }

  while (remaining > 0) {
    const beforeLast = planDays[planDays.length - 2] || planDays[0]
    const spareDay = {
      place: beforeLast.place + ' (spare day)',
      sleepAltitude: beforeLast.sleepAltitude,
      description: 'Spare day for bad weather, flight delays or extra rest.',
      isAddedDay: true,
    }
    planDays.splice(Math.max(planDays.length - 1, 0), 0, spareDay)
    remaining = remaining - 1
  }

  // Number the days again from 1
  for (let index = 0; index < planDays.length; index++) {
    planDays[index].dayNo = index + 1
  }
  return planDays
}

// Fee for one person for one permit, in NPR.
// Nepali citizens pay none of the foreign or SAARC fees and need no restricted-area permit.
export function permitFeeForPerson(permit, nationality, daysInArea, startDate) {
  if (nationality === 'nepali') {
    return 0
  }

  // Restricted-area permits are charged per day spent in the area
  if (permit.fee_npr_per_day) {
    if (permit.name.toLowerCase().includes('manaslu')) {
      return manasluRestrictedFee(daysInArea, startDate)
    }
    return permit.fee_npr_per_day * daysInArea
  }

  let fee = permit.fee_foreigner_npr || 0
  if (nationality === 'saarc' && permit.fee_saarc_npr !== null && permit.fee_saarc_npr !== undefined) {
    fee = permit.fee_saarc_npr
  }
  if (permit.notes && permit.notes.includes('13% VAT')) {
    fee = Math.round(fee * (1 + VAT_RATE))
  }
  return fee
}

// Manaslu: a flat fee for the first week, then a daily fee. September to November costs more.
function manasluRestrictedFee(daysInArea, startDate) {
  const month = Number(startDate.slice(5, 7))
  const isPeakSeason = month >= 9 && month <= 11
  let firstWeekFee = 10125
  let dailyFee = 1350
  if (isPeakSeason) {
    firstWeekFee = 13500
    dailyFee = 2025
  }
  const extraDays = Math.max(daysInArea - RESTRICTED_FIRST_WEEK_DAYS, 0)
  return firstWeekFee + extraDays * dailyFee
}

// Guide rule: from 1 April 2023 foreigners need a licensed guide in national parks and
// conservation areas. Khumbu is the exception because the local municipality rejected it.
export function guideRuleFor(trek, nationality) {
  if (nationality === 'nepali') {
    return {
      guideRequired: false,
      guideNote: 'Nepali citizens may trek without a guide. A guide is still recommended at high altitude.',
    }
  }
  if (trek.region === 'Khumbu') {
    return {
      guideRequired: false,
      guideNote: 'The Khumbu Pasang Lhamu Rural Municipality allows independent trekking, ' +
        'but a licensed guide is strongly recommended above 4,000 m.',
    }
  }
  if (trek.requires_guide) {
    return {
      guideRequired: true,
      guideNote: 'Foreign trekkers must hire a licensed guide in this area (rule in force since 1 April 2023).',
    }
  }
  return {
    guideRequired: false,
    guideNote: 'A guide is not required on this trek, but one is recommended.',
  }
}
