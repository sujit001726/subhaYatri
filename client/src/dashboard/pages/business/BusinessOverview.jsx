// Business overview: bookings, revenue, held money, Trust Score,
// upcoming trips and a six-month bookings chart.

import { Link } from 'react-router-dom'
import { formatRupees } from '../../../lib/api.js'
import { useAuth } from '../../../lib/auth.jsx'
import { BarChart, TrustRing } from '../../components/charts.jsx'
import { EmptyState, ErrorState, PageHeader, Panel, Skeleton, SkeletonStats, StatCard, StatusBadge } from '../../components/ui.jsx'
import { bookingTitle, countByMonth, field, firstOf, formatDate, listFrom, useApiData } from '../../lib.js'

export default function BusinessOverview() {
  const { user } = useAuth()
  const statsQuery = useApiData('/company/stats')
  const bookingsQuery = useApiData('/bookings/mine')

  const stats = statsQuery.data || {}
  const bookings = listFrom(bookingsQuery.data, 'bookings')
  const monthly = countByMonth(bookings, 'createdAt')

  let requestCount = 0
  for (const booking of bookings) {
    if (booking.status === 'requested') {
      requestCount += 1
    }
  }

  let upcoming = stats.upcoming
  if (!Array.isArray(upcoming)) {
    upcoming = []
    for (const booking of bookings) {
      if (['accepted', 'paid', 'in_progress'].includes(booking.status)) {
        upcoming.push(booking)
      }
    }
  }

  let bookingCount = stats.bookings
  if (typeof bookingCount !== 'number') {
    bookingCount = bookings.length
  }

  let companyName = 'Your Company'
  if (user.company && user.company.name) {
    companyName = user.company.name
  }

  const trustScore = firstOf(stats, ['trustScore']) || 0
  const rating = stats.rating

  return (
    <div className="dpage">
      <PageHeader
        title={companyName}
        description="Bookings, revenue and reputation at a glance."
        actions={
          requestCount > 0 && (
            <Link to="/dashboard/requests" className="dbtn dbtn--dark">
              Review {requestCount} Request{requestCount === 1 ? '' : 's'}
            </Link>
          )
        }
      />

      {statsQuery.isLoading && !statsQuery.data && <SkeletonStats />}
      {statsQuery.error && statsQuery.error.status !== 404 && <ErrorState error={statsQuery.error} onRetry={statsQuery.reload} />}
      {(statsQuery.data || (statsQuery.error && statsQuery.error.status === 404)) && (
        <div className="dstats">
          <StatCard label="Bookings" value={bookingCount} hint={requestCount + ' awaiting your reply'} />
          <StatCard label="Revenue Released" value={formatRupees(field(stats, 'revenuePaisa'))} hint="Paid out to your account" />
          <StatCard label="Held By Platform" value={formatRupees(field(stats, 'heldPaisa'))} hint="Released after trips complete" />
          <StatCard label="Average Rating" value={rating ? Number(rating).toFixed(1) + ' / 5' : '—'} hint="From verified reviews" />
        </div>
      )}

      <div className="dgrid dgrid--wide-left">
        <Panel title="Bookings By Month">
          {bookingsQuery.isLoading && !bookingsQuery.data ? <Skeleton rows={1} height={160} /> : <BarChart data={monthly} />}
        </Panel>
        <Panel title="Trust Score">
          <div className="dtrust">
            <TrustRing score={trustScore} />
            <p className="dtrust__text">
              Built from ratings, completed trips and cancellations. A higher score ranks your offers higher.
            </p>
          </div>
        </Panel>
        <Panel
          title="Upcoming Trips"
          className="dgrid__full"
          action={<Link to="/dashboard/requests" className="dlink">All Bookings</Link>}
        >
          {upcoming.length === 0 ? (
            <EmptyState icon="calendar" title="No Upcoming Trips" body="Accepted and paid bookings will be listed here." />
          ) : (
            <ul className="drows">
              {upcoming.slice(0, 6).map((booking) => (
                <li key={booking.id} className="drow">
                  <div className="drow__main">
                    <p className="drow__title">{bookingTitle(booking)}</p>
                    <p className="drow__meta">
                      {firstOf(booking, ['travellerName', 'customerName']) || 'Traveller'} · {formatDate(field(booking, 'startDate'))}
                    </p>
                  </div>
                  <StatusBadge status={booking.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  )
}
