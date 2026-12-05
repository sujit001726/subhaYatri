// Saved trek plans: cost, permits and altitude warnings, with the day-by-day route on demand.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatRupees } from '../../../lib/api.js'
import { EmptyState, PageHeader, QueryState, Skeleton } from '../../components/ui.jsx'
import { field, firstOf, formatDate, listFrom, statusLabel, useApiData } from '../../lib.js'

function planName(item) {
  const name = firstOf(item, ['trekName', 'name'])
  if (name) {
    return name
  }
  const request = item.request || {}
  const slug = field(request, 'trekSlug')
  if (slug) {
    return statusLabel(String(slug).replace(/-/g, '_'))
  }
  return 'Trek Plan #' + item.id
}

function ItineraryCard({ item }) {
  const [isOpen, setIsOpen] = useState(false)
  const request = item.request || {}
  const plan = item.plan || {}
  const days = plan.days || []
  const permits = plan.permits || []
  const warnings = field(plan, 'altitudeWarnings') || []
  const cost = field(plan, 'costBreakdown') || {}

  return (
    <article className="dplan">
      <div className="dplan__head">
        <div>
          <h3 className="dplan__title">{planName(item)}</h3>
          <p className="dtrip__meta">
            Starts {formatDate(field(request, 'startDate'))} · {days.length} days · {field(request, 'travellers') || 1} travellers
          </p>
        </div>
        <p className="dplan__total">{formatRupees(field(cost, 'totalPaisa'))}</p>
      </div>

      <dl className="dtrip__facts">
        <div>
          <dt>Trek</dt>
          <dd>{formatRupees(field(cost, 'trekPaisa'))}</dd>
        </div>
        <div>
          <dt>Permits</dt>
          <dd>{formatRupees(field(cost, 'permitsPaisa'))}</dd>
        </div>
        <div>
          <dt>Guide</dt>
          <dd>{field(plan, 'guideRequired') ? 'Required' : 'Optional'}</dd>
        </div>
        <div>
          <dt>Saved</dt>
          <dd>{formatDate(field(item, 'createdAt'))}</dd>
        </div>
      </dl>

      {warnings.length > 0 && (
        <ul className="dplan__warnings">
          {warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      )}

      {permits.length > 0 && (
        <p className="dplan__permits">
          {permits.map((permit) => permit.name).join(' · ')}
        </p>
      )}

      {days.length > 0 && (
        <button type="button" className="dlink dplan__toggle" onClick={() => setIsOpen(!isOpen)} aria-expanded={isOpen}>
          {isOpen ? 'Hide Day-By-Day Route' : 'Show Day-By-Day Route'}
        </button>
      )}
      {isOpen && (
        <ol className="dplan__days">
          {days.map((day) => (
            <li key={field(day, 'dayNo')}>
              <span className="dplan__day">Day {field(day, 'dayNo')}</span>
              <span className="dplan__place">{day.place}</span>
              <span className="dplan__alt">{field(day, 'sleepAltitude')} m</span>
            </li>
          ))}
        </ol>
      )}
    </article>
  )
}

export default function ItinerariesPage() {
  const query = useApiData('/itinerary/mine')
  const items = listFrom(query.data, 'itineraries')

  return (
    <div className="dpage">
      <PageHeader
        title="Itineraries"
        description="Plans you created with the trek planner, with permits and costs worked out."
        actions={
          <Link to="/plan" className="dbtn dbtn--dark">
            New Plan
          </Link>
        }
      />
      <QueryState query={query} skeleton={<Skeleton rows={2} height={200} />}>
        {items.length === 0 ? (
          <div className="dpanel">
            <EmptyState
              icon="itinerary"
              title="No Saved Plans"
              body="Use the planner to build a day-by-day route with permits, cost and altitude checks. Signed-in plans are saved here."
              action={
                <Link to="/plan" className="dbtn dbtn--dark">
                  Open Planner
                </Link>
              }
            />
          </div>
        ) : (
          <div className="dtrips">
            {items.map((item) => (
              <ItineraryCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </QueryState>
    </div>
  )
}
