// Turns one day's forecast and sleeping altitude into a risk level and plain-English advice.
// Thresholds are deliberately simple so travellers and examiners can follow them.

// WMO weather codes for heavy rain, heavy snow, heavy showers and thunderstorms
const SEVERE_WEATHER_CODES = [65, 67, 75, 82, 86, 95, 96, 99]

const RISK_ORDER = { low: 0, medium: 1, high: 2 }

function raiseRisk(currentRisk, newRisk) {
  if (RISK_ORDER[newRisk] > RISK_ORDER[currentRisk]) {
    return newRisk
  }
  return currentRisk
}

// `forecast` can be null when no forecast exists for that date
export function assessDay(altitude, forecast) {
  let risk = 'low'
  const advice = []

  if (forecast) {
    if (forecast.tempMin !== null && forecast.tempMin <= -15) {
      risk = raiseRisk(risk, 'high')
      advice.push('Extreme cold at night (' + forecast.tempMin + '°C): a four-season sleeping bag and down jacket are essential.')
    } else if (forecast.tempMin !== null && forecast.tempMin <= -5) {
      risk = raiseRisk(risk, 'medium')
      advice.push('Freezing night (' + forecast.tempMin + '°C): pack warm layers, gloves and a hat.')
    }

    if (forecast.snowfall !== null && forecast.snowfall >= 10) {
      risk = raiseRisk(risk, 'high')
      advice.push('Heavy snow expected (' + forecast.snowfall + ' cm): passes may close, so confirm the route with your guide.')
    } else if (forecast.snowfall !== null && forecast.snowfall > 0) {
      risk = raiseRisk(risk, 'medium')
      advice.push('Some snow expected (' + forecast.snowfall + ' cm): wear waterproof boots and consider microspikes.')
    }

    if (forecast.wind !== null && forecast.wind >= 50) {
      risk = raiseRisk(risk, 'high')
      advice.push('Strong wind (' + forecast.wind + ' km/h): avoid exposed ridges and high passes.')
    } else if (forecast.wind !== null && forecast.wind >= 30) {
      risk = raiseRisk(risk, 'medium')
      advice.push('Windy (' + forecast.wind + ' km/h): wind chill will make it feel much colder.')
    }

    if (forecast.precipitation !== null && forecast.precipitation >= 10) {
      risk = raiseRisk(risk, 'medium')
      advice.push('Heavy rain or snow (' + forecast.precipitation + ' mm): trails may be slippery; allow extra time.')
    }

    if (SEVERE_WEATHER_CODES.includes(forecast.code)) {
      risk = raiseRisk(risk, 'high')
      advice.push('Severe weather is forecast. Consider waiting a day before moving higher.')
    }
  } else {
    advice.push('No forecast is available for this date yet (forecasts cover the next 16 days).')
  }

  if (altitude >= 5000) {
    risk = raiseRisk(risk, 'medium')
    advice.push('Very high altitude (' + altitude + ' m): move slowly, drink plenty of water and descend at once if symptoms worsen.')
  } else if (altitude >= 4000) {
    risk = raiseRisk(risk, 'medium')
    advice.push('Sleeping above 4,000 m: watch for headache, nausea and poor sleep, which are early signs of altitude sickness.')
  }

  if (advice.length === 0) {
    advice.push('Good conditions expected. Carry layers, as mountain weather changes quickly.')
  }

  return { risk, advice: advice.join(' ') }
}
