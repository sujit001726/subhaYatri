// Public family view (/track/:token): latest check-ins on a map and a timeline.
// No sign-in needed; the server shares no names or contact details. Refreshes every minute.

import { useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MapContainer, TileLayer, CircleMarker, Polyline, Tooltip, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import Footer from '../components/Footer.jsx'
import Crumbs from '../components/page/Crumbs.jsx'
import { LoadingBlock, ErrorBlock, EmptyBlock } from '../components/page/States.jsx'
import { useFetch } from '../components/page/useFetch.js'
import { useReveal } from '../components/page/useReveal.js'
import { useNoIndex } from '../components/page/useNoIndex.js'
import { formatDate, formatDateTime, formatMetres } from '../components/page/format.js'
import { useSeo } from '../lib/seo.js'
import './pages.css'

const REFRESH_MS = 60 * 1000
const NEPAL_CENTRE = [28.2, 84.1]
const ACCENT = '#C8362B'
const INK = '#101816'

const STATUS_LABELS = {
  requested: 'Requested', accepted: 'Confirmed', paid: 'Paid', in_progress: 'On the Trail',
  completed: 'Completed', cancelled: 'Cancelled', rejected: 'Rejected',
}

// Moves the map so every check-in is visible
function FitToPoints({ points }) {
  const map = useMap()
  useEffect(() => {
    if (points.length === 1) {
      map.setView(points[0], 12)
    } else if (points.length > 1) {
      map.fitBounds(points, { padding: [40, 40] })
    }
  }, [points.length])
  return null
}

export default function TrackPage() {
  const { token } = useParams()
  const pageRef = useRef(null)
  const { data, isLoading, error, errorStatus, reload } = useFetch('/tracking/public/' + token)

  useNoIndex()
  useSeo({ title: 'Live Trek Tracking', description: 'Follow a SubhaYatri trek: latest check-ins on a map with altitude and time.', path: '/track/' + token })

  // Refresh quietly so the family always sees the latest position
  useEffect(() => {
    const timer = setInterval(reload, REFRESH_MS)
    return () => clearInterval(timer)
  })

  useReveal(pageRef, [data ? 1 : 0])

  let checkins = []
  if (data && data.checkins) {
    checkins = data.checkins
  }
  // The API sends newest first; the route line runs oldest to newest
  const points = []
  for (let index = checkins.length - 1; index >= 0; index--) {
    points.push([checkins[index].latitude, checkins[index].longitude])
  }

  let trekName = 'Live Trek Tracking'
  if (data && data.trek && data.trek.name) {
    trekName = data.trek.name
  }

  let body
  if (isLoading && !data) {
    body = <LoadingBlock label="Loading the latest position" rows={4} />
  } else if (error && !data) {
    if (errorStatus === 404) {
      body = (
        <EmptyBlock title="Tracking Link Not Available" text="This link is not valid or has expired. Ask the traveller to share a new link from their dashboard.">
          <Link to="/" className="btn btn--dark btn--sm">Visit SubhaYatri</Link>
        </EmptyBlock>
      )
    } else {
      body = <ErrorBlock message={error} onRetry={reload} />
    }
  } else {
    const latest = checkins[0]
    body = (
      <div className="track">
        <div className="track__map reveal">
          <MapContainer center={NEPAL_CENTRE} zoom={7} scrollWheelZoom={false} style={{ height: '100%' }}>
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {points.length > 1 && <Polyline positions={points} pathOptions={{ color: INK, weight: 3, opacity: 0.7, dashArray: '6 8' }} />}
            {checkins.map((checkin, index) => (
              <CircleMarker
                key={checkin.recordedAt + index}
                center={[checkin.latitude, checkin.longitude]}
                radius={index === 0 ? 9 : 5}
                pathOptions={{ color: '#FFFFFF', weight: 2, fillColor: index === 0 ? ACCENT : INK, fillOpacity: 1 }}
              >
                <Tooltip>{formatDateTime(checkin.recordedAt)}{checkin.altitude ? ' · ' + formatMetres(checkin.altitude) : ''}</Tooltip>
              </CircleMarker>
            ))}
            <FitToPoints points={points} />
          </MapContainer>
        </div>

        <aside className="track__side reveal" aria-labelledby="timeline-title">
          <h2 id="timeline-title">Check-In Timeline</h2>
          {latest ? (
            <p className="muted-dark">Last update {formatDateTime(latest.recordedAt)}{latest.altitude ? ' at ' + formatMetres(latest.altitude) : ''}.</p>
          ) : (
            <p className="muted-dark">No check-ins yet. Positions appear here once the trek starts; phones without signal send them later.</p>
          )}
          <ol className="timeline">
            {checkins.map((checkin, index) => (
              <li key={checkin.recordedAt + index}>
                <strong>{checkin.altitude ? formatMetres(checkin.altitude) : 'Position update'}</strong>
                <span>{formatDateTime(checkin.recordedAt)}</span>
                {checkin.note && <p>{checkin.note}</p>}
              </li>
            ))}
          </ol>
        </aside>
      </div>
    )
  }

  return (
    <>
      <main className="page" ref={pageRef}>
        <header className="page-head container">
          <Crumbs items={[{ name: 'Home', path: '/' }, { name: 'Live Tracking', path: '/track/' + token }]} />
          <div className="page-head__grid">
            <div>
              <p className="eyebrow eyebrow--dark reveal">Live Trek Tracking</p>
              <h1 className="page-title reveal">{trekName}</h1>
            </div>
            <div className="reveal">
              <p className="page-lead">
                {data && data.startDate ? 'Trek dates ' + formatDate(data.startDate) + ' – ' + formatDate(data.endDate) + '. ' : ''}
                Shared by the traveller so family can follow their progress. The page refreshes every minute.
              </p>
              {data && (
                <div className="status-row">
                  <span className="status-pill status-pill--live">{STATUS_LABELS[data.status] || data.status}</span>
                  <span className="status-pill">{checkins.length} check-ins</span>
                  {data.hasOpenSos && <span className="status-pill status-pill--alert">SOS alert open · SubhaYatri safety team notified</span>}
                </div>
              )}
            </div>
          </div>
        </header>
        <section className="container results" aria-label="Map and timeline">{body}</section>
      </main>
      <Footer />
    </>
  )
}
