// Traveller overview: the next trip, where the payment stands, and a few totals.

import { Link } from 'react-router-dom'
import { formatRupees } from '../../../lib/api.js'
import { useAuth } from '../../../lib/auth.jsx'
import { EmptyState, PageHeader, Panel, QueryState, SkeletonStats, StatCard, StatusBadge } from '../../components/ui.jsx'
import { bookingTitle, bookingType, field, firstOf, formatDate, listFrom, useApiData } from '../../lib.js'
import { StatusTimeline, paymentForBooking, paymentText } from './TripsPage.jsx'

const ACTIVE_STATUSES = ['requested', 'accepted', 'paid', 'in_progress']

function daysUntil(dateValue) {
  const start = new Date(dateValue)
  if (Number.isNaN(start.getTime())) {
    return null
  }
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((start - today) / 86400000)
}

export default function TravellerOverview() {
  const { user } = useAuth()
  const bookingsQuery = useApiData('/bookings/mine')
  const paymentsQuery = useApiData('/payments/mine')
  const itineraryQuery = useApiData('/itinerary/mine')

  const bookings = listFrom(bookingsQuery.data, 'bookings')
  const payments = listFrom(paymentsQuery.data, 'payments')
  const plans = listFrom(itineraryQuery.data, 'itineraries')

  // Next trip: the active booking with the earliest start date
  let nextTrip = null
  let completedCount = 0
  let activeCount = 0
  let heldPaisa = 0
  for (const booking of bookings) {
    if (booking.status === 'completed') {
      completedCount += 1
    }
    if (ACTIVE_STATUSES.includes(booking.status)) {
      activeCount += 1
      if (!nextTrip || new Date(field(booking, 'startDate')) < new Date(field(nextTrip, 'startDate'))) {
        nextTrip = booking
      }
    }
  }
  for (const payment of payments) {
    if (payment.status === 'paid_held') {
      heldPaisa += Number(firstOf(payment, ['amountPaisa', 'amount']) || 0)
    }
  }

  const firstName = (user.fullName || '').split(' ')[0]

  let nextPayment = null
  let countdown = null
  if (nextTrip) {
    nextPayment = paymentForBooking(nextTrip, payments)
    countdown = daysUntil(field(nextTrip, 'startDate'))
  }

  return (
    <div className="dpage">
      <PageHeader title={'Welcome Back, ' + firstName} description="Your trips, payments and plans in one place." />

      <QueryState query={bookingsQuery} skeleton={<SkeletonStats />}>
        <div className="dstats">
          <StatCard label="Active Bookings" value={activeCount} />
          <StatCard label="Completed Treks" value={completedCount} />
          <StatCard label="Payment Held" value={formatRupees(heldPaisa)} hint="Released only after your trek" />
          <StatCard label="Saved Plans" value={plans.length} />
        </div>

        <div className="dgrid dgrid--wide-left">
          <Panel title="Next Trip" action={<Link to="/dashboard/trips" className="dlink">All Trips</Link>}>
            {nextTrip ? (
              <div className="dnext">
                <div className="dnext__top">
                  <div>
                    <p className="dtrip__type">{bookingType(nextTrip)}</p>
                    <h3 className="dnext__title">{bookingTitle(nextTrip)}</h3>
                    <p className="dtrip__meta">
                      {formatDate(field(nextTrip, 'startDate'))} – {formatDate(field(nextTrip, 'endDate'))}
                    </p>
                  </div>
                  {countdown !== null && countdown >= 0 && (
                    <div className="dnext__count">
                      <span className="dnext__days">{countdown}</span>
                      <span className="dnext__unit">{countdown === 1 ? 'day to go' : 'days to go'}</span>
                    </div>
                  )}
                </div>
                <StatusTimeline status={nextTrip.status} />
                <div className="dnext__foot">
                  <StatusBadge status={nextTrip.status} />
                  <span className="dtrip__note">
                    {paymentText(nextPayment) || 'Total ' + formatRupees(field(nextTrip, 'totalPaisa'))}
                  </span>
                </div>
              </div>
            ) : (
              <EmptyState
                icon="trips"
                title="No Trip Planned"
                body="Plan a trek to see permits, costs and altitude warnings before you book."
                action={
                  <Link to="/plan" className="dbtn dbtn--dark">
                    Plan A Trek
                  </Link>
                }
              />
            )}
          </Panel>

          <Panel title="Quick Actions">
            <div className="dquick">
              <Link to="/dashboard/live" className="dquick__item">
                <span className="dquick__label">Live Trek</span>
                <span className="dquick__text">Check in and share your route with family</span>
              </Link>
              <Link to="/dashboard/messages" className="dquick__item">
                <span className="dquick__label">Messages</span>
                <span className="dquick__text">Talk with your company and guide</span>
              </Link>
              <Link to="/dashboard/itineraries" className="dquick__item">
                <span className="dquick__label">Itineraries</span>
                <span className="dquick__text">Saved day-by-day plans and costs</span>
              </Link>
            </div>
          </Panel>
        </div>
      </QueryState>
    </div>
  )
}
