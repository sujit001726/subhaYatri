// Weather advisor for a trek: forecast at key overnight stops with a risk badge and advice.
// Data comes from GET /weather/:slug (Open-Meteo, cached by the server for one hour).

import { useEffect, useState } from 'react'
import { api } from '../../lib/api.js'
import { formatDate, formatMetres } from './format.js'
import { LoadingBlock, EmptyBlock, ErrorBlock } from './States.jsx'

const ROWS_SHOWN_FIRST = 6
const RISK_LABELS = { low: 'Low Risk', medium: 'Medium Risk', high: 'High Risk' }

function roundOrDash(value, unit) {
  if (value === null || value === undefined) {
    return '—'
  }
  return Math.round(Number(value)) + unit
}

export default function WeatherAdvisor({ slug }) {
  const [days, setDays] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    let isCurrent = true
    setIsLoading(true)
    setError('')
    api('/weather/' + slug)
      .then((data) => {
        if (isCurrent) {
          setDays(data.days || [])
        }
      })
      .catch((requestError) => {
        if (isCurrent) {
          setError(requestError.message)
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoading(false)
        }
      })
    return () => {
      isCurrent = false
    }
  }, [slug, reloadKey])

  let content
  if (isLoading) {
    content = <LoadingBlock label="Loading the forecast" rows={4} />
  } else if (error) {
    content = <ErrorBlock message={error} onRetry={() => setReloadKey(reloadKey + 1)} />
  } else if (days.length === 0) {
    content = <EmptyBlock title="No Forecast Available" text="The forecast service did not return data for this route. Please check again later." />
  } else {
    let visibleDays = days
    if (!showAll) {
      visibleDays = days.slice(0, ROWS_SHOWN_FIRST)
    }
    content = (
      <>
      <ul className="wx__list">
        {visibleDays.map((day, index) => {
          let risk = day.risk
          if (!RISK_LABELS[risk]) {
            risk = 'low'
          }
          return (
            <li key={day.place + index} className="wx__row reveal">
              <div className="wx__place">
                <strong>{day.place}</strong>
                <span>{formatMetres(day.altitude)} · {formatDate(day.date)}</span>
              </div>
              <dl className="wx__stats">
                <div><dt>High / Low</dt><dd>{roundOrDash(day.tempMax, '°')} / {roundOrDash(day.tempMin, '°C')}</dd></div>
                <div><dt>Snowfall</dt><dd>{roundOrDash(day.snowfall, ' cm')}</dd></div>
                <div><dt>Rain</dt><dd>{roundOrDash(day.precipitation, ' mm')}</dd></div>
                <div><dt>Wind</dt><dd>{roundOrDash(day.wind, ' km/h')}</dd></div>
              </dl>
              <div className="wx__advice">
                <span className={'risk risk--' + risk}>{RISK_LABELS[risk]}</span>
                {day.advice && <p>{day.advice}</p>}
              </div>
            </li>
          )
        })}
      </ul>
      {days.length > ROWS_SHOWN_FIRST && (
        <button type="button" className="link-btn wx__more" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show fewer days' : 'Show all ' + days.length + ' days'}
        </button>
      )}
      </>
    )
  }

  return (
    <div className="wx">
      {content}
      <p className="wx__credit">
        Forecast data by <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a> (CC BY 4.0). Conditions change quickly at altitude; confirm with your guide each morning.
      </p>
    </div>
  )
}
