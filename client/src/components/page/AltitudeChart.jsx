// Altitude profile: one bar per night, drawn as a simple SVG with HTML labels around it.
// Bars that climb more than 500 m above 3,000 m are marked in the accent colour.
// Signature motion of the trek page: the bars rise from the baseline once, when scrolled into view.

import { useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'

const SAFE_GAIN_METRES = 500
const ACCLIMATISATION_LINE = 3000
const BAR_SLOT = 10

function buildTicks(maxScale) {
  const ticks = []
  for (let metres = 1000; metres < maxScale; metres += 1000) {
    ticks.push(metres)
  }
  return ticks
}

export default function AltitudeChart({ days }) {
  const chartRef = useRef(null)

  useGSAP(() => {
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('.alt__bar', {
        scaleY: 0,
        transformOrigin: '50% 100%',
        duration: 0.5,
        ease: 'power3.out',
        stagger: 0.035,
        scrollTrigger: { trigger: chartRef.current, start: 'top 78%', once: true },
      })
    })
  }, { scope: chartRef, dependencies: [days.length] })

  let highest = 0
  for (const day of days) {
    if (Number(day.sleepAltitude) > highest) {
      highest = Number(day.sleepAltitude)
    }
  }
  const maxScale = Math.ceil((highest + 600) / 1000) * 1000
  const ticks = buildTicks(maxScale)

  // Plain-language summary for screen readers
  const summaryParts = []
  for (const day of days) {
    summaryParts.push('Day ' + day.dayNo + ' ' + day.sleepAltitude + ' m')
  }

  const bars = []
  let previousAltitude = 0
  for (let index = 0; index < days.length; index++) {
    const altitude = Number(days[index].sleepAltitude)
    const height = (altitude / maxScale) * 100
    const gain = altitude - previousAltitude
    const isSteep = index > 0 && altitude > ACCLIMATISATION_LINE && gain > SAFE_GAIN_METRES
    previousAltitude = altitude

    let barClass = 'alt__bar'
    if (isSteep) {
      barClass = 'alt__bar is-steep'
    }
    bars.push(
      <rect key={days[index].dayNo} className={barClass} x={index * BAR_SLOT + 2} width={BAR_SLOT - 4} y={100 - height} height={height}>
        <title>{'Day ' + days[index].dayNo + ': ' + days[index].place + ', ' + altitude.toLocaleString('en-IN') + ' m'}</title>
      </rect>
    )
  }

  const thresholdY = 100 - (ACCLIMATISATION_LINE / maxScale) * 100

  return (
    <figure className="alt" ref={chartRef}>
      <div className="alt__plot" role="img" aria-label={'Sleeping altitude by day: ' + summaryParts.join(', ')}>
        {ticks.map((tick) => (
          <span key={tick} className="alt__tick" style={{ bottom: (tick / maxScale) * 100 + '%' }}>
            {tick.toLocaleString('en-IN')} m
          </span>
        ))}
        <svg viewBox={'0 0 ' + days.length * BAR_SLOT + ' 100'} preserveAspectRatio="none" aria-hidden="true">
          {bars}
          <line className="alt__threshold" x1="0" x2={days.length * BAR_SLOT} y1={thresholdY} y2={thresholdY} vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
      <ol className="alt__days" aria-hidden="true" style={{ '--count': days.length }}>
        {days.map((day) => <li key={day.dayNo}>{day.dayNo}</li>)}
      </ol>
      <figcaption className="alt__legend">
        <span><i className="alt__key" /> Sleeping altitude</span>
        <span><i className="alt__key alt__key--steep" /> Gain over 500 m above 3,000 m</span>
        <span><i className="alt__key alt__key--line" /> 3,000 m acclimatisation line</span>
      </figcaption>
    </figure>
  )
}
