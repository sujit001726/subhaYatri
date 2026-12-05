// Two small charts drawn in plain SVG: a monthly bar chart and the Trust Score ring.
// No chart library, so they stay light and match the dashboard tokens exactly.

const CHART_HEIGHT = 140

// Bars are plain blocks sized in percent; labels stay as HTML text so they never shrink on phones
export function BarChart({ data, label = 'Bookings' }) {
  let maxValue = 0
  let total = 0
  for (const item of data) {
    if (item.value > maxValue) {
      maxValue = item.value
    }
    total += item.value
  }

  return (
    <figure className="dchart" role="img" aria-label={label + ' per month, ' + total + ' in total'}>
      <div className="dchart__plot" style={{ height: CHART_HEIGHT }}>
        {data.map((item, index) => {
          let percent = 0
          if (maxValue > 0) {
            percent = (item.value / maxValue) * 82
          }
          if (item.value > 0 && percent < 4) {
            percent = 4
          }
          const isLast = index === data.length - 1
          return (
            <div key={item.label + index} className="dchart__col">
              <span className="dchart__value">{item.value > 0 ? item.value : ''}</span>
              <span
                className={isLast ? 'dchart__bar is-current' : 'dchart__bar'}
                style={{ height: percent + '%' }}
              />
            </div>
          )
        })}
      </div>
      <div className="dchart__labels">
        {data.map((item, index) => (
          <span key={item.label + index} className="dchart__label">
            {item.label}
          </span>
        ))}
      </div>
    </figure>
  )
}

const RING_RADIUS = 52
const RING_LENGTH = 2 * Math.PI * RING_RADIUS

export function TrustRing({ score }) {
  let safeScore = Number(score)
  if (Number.isNaN(safeScore) || safeScore < 0) {
    safeScore = 0
  }
  if (safeScore > 100) {
    safeScore = 100
  }
  const filled = (safeScore / 100) * RING_LENGTH

  return (
    <div className="dring" role="img" aria-label={'Trust Score ' + Math.round(safeScore) + ' out of 100'}>
      <svg viewBox="0 0 128 128" width="128" height="128">
        <circle cx="64" cy="64" r={RING_RADIUS} className="dring__track" />
        <circle
          cx="64"
          cy="64"
          r={RING_RADIUS}
          className="dring__fill"
          strokeDasharray={filled + ' ' + RING_LENGTH}
          transform="rotate(-90 64 64)"
        />
      </svg>
      <div className="dring__text">
        <span className="dring__score">{Math.round(safeScore)}</span>
        <span className="dring__of">/ 100</span>
      </div>
    </div>
  )
}
