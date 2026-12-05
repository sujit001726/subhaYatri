// Traveller bookings: one card per trip with a status timeline,
// payment state, Pay Advance (Khalti) for accepted trips and Cancel for open requests.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, formatRupees } from '../../../lib/api.js'
import {
  ConfirmDialog,
  EmptyState,
  PageHeader,
  QueryState,
  Skeleton,
  StatusBadge,
  Tabs,
  useToast,
} from '../../components/ui.jsx'
import {
  bookingTitle,
  bookingType,
  errorMessage,
  field,
  firstOf,
  formatDate,
  listFrom,
  useApiData,
} from '../../lib.js'

const TIMELINE_STEPS = [
  { status: 'requested', label: 'Requested' },
  { status: 'accepted', label: 'Accepted' },
  { status: 'paid', label: 'Advance Paid' },
  { status: 'in_progress', label: 'On Trek' },
  { status: 'completed', label: 'Completed' },
]

const UPCOMING_STATUSES = ['requested', 'accepted', 'paid', 'in_progress']

// Finds the payment that belongs to a booking (payments are listed separately)
export function paymentForBooking(booking, payments) {
  const ownStatus = field(booking, 'paymentStatus')
  if (ownStatus) {
    return { status: ownStatus, amountPaisa: field(booking, 'advancePaisa') }
  }
  for (const payment of payments) {
    if (Number(field(payment, 'bookingId')) === Number(booking.id)) {
      return payment
    }
  }
  return null
}

export function paymentText(payment) {
  if (!payment) {
    return ''
  }
  const amount = formatRupees(firstOf(payment, ['amountPaisa', 'amount']))
  if (payment.status === 'paid_held') {
    return amount + ' held safely until your trek is completed'
  }
  if (payment.status === 'release_pending') {
    return amount + ' is being released to the company'
  }
  if (payment.status === 'released') {
    return amount + ' released to the company after your trek'
  }
  if (payment.status === 'initiated') {
    return 'Payment started but not finished'
  }
  if (payment.status === 'refunded') {
    return amount + ' refunded'
  }
  return ''
}

export function StatusTimeline({ status }) {
  if (status === 'rejected' || status === 'cancelled') {
    return null
  }
  let reachedIndex = 0
  for (let index = 0; index < TIMELINE_STEPS.length; index++) {
    if (TIMELINE_STEPS[index].status === status) {
      reachedIndex = index
    }
  }
  return (
    <ol className="dtimeline" aria-label="Booking progress">
      {TIMELINE_STEPS.map((step, index) => {
        let className = 'dtimeline__step'
        if (index < reachedIndex) {
          className += ' is-done'
        }
        if (index === reachedIndex) {
          className += ' is-current'
        }
        return (
          <li key={step.status} className={className}>
            <span className="dtimeline__dot" />
            <span className="dtimeline__label">{step.label}</span>
          </li>
        )
      })}
    </ol>
  )
}

function TripCard({ booking, payment, onPay, onCancel, isPaying }) {
  const status = booking.status
  const companyName = firstOf(booking, ['companyName', 'hotelName'])
  const travellers = firstOf(booking, ['travellersCount', 'travellers'])
  const note = paymentText(payment)

  return (
    <article className="dtrip">
      <div className="dtrip__head">
        <div>
          <p className="dtrip__type">{bookingType(booking)}</p>
          <h3 className="dtrip__title">{bookingTitle(booking)}</h3>
          {companyName && <p className="dtrip__meta">with {companyName}</p>}
        </div>
        <StatusBadge status={status} />
      </div>

      <dl className="dtrip__facts">
        <div>
          <dt>Dates</dt>
          <dd>
            {formatDate(field(booking, 'startDate'))} – {formatDate(field(booking, 'endDate'))}
          </dd>
        </div>
        <div>
          <dt>Travellers</dt>
          <dd>{travellers || 1}</dd>
        </div>
        <div>
          <dt>Total</dt>
          <dd>{formatRupees(field(booking, 'totalPaisa'))}</dd>
        </div>
        <div>
          <dt>Advance (30%)</dt>
          <dd>{formatRupees(field(booking, 'advancePaisa'))}</dd>
        </div>
      </dl>

      <StatusTimeline status={status} />

      {(note || status === 'accepted' || status === 'requested') && (
        <div className="dtrip__foot">
          <p className="dtrip__note">
            {note && <StatusBadge status={payment.status} label={payment.status === 'paid_held' ? 'Payment Held' : undefined} />}
            <span>{note || (status === 'accepted' ? 'Accepted. Pay the advance to confirm your place.' : 'Waiting for the company to respond.')}</span>
          </p>
          <div className="dtrip__actions">
            {status === 'requested' && (
              <button type="button" className="dbtn dbtn--ghost" onClick={() => onCancel(booking)}>
                Cancel Request
              </button>
            )}
            {status === 'accepted' && (
              <button type="button" className="dbtn dbtn--accent" onClick={() => onPay(booking)} disabled={isPaying}>
                {isPaying ? 'Opening Khalti…' : 'Pay Advance ' + formatRupees(field(booking, 'advancePaisa'))}
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  )
}

export default function TripsPage() {
  const bookingsQuery = useApiData('/bookings/mine')
  const paymentsQuery = useApiData('/payments/mine')
  const showToast = useToast()
  const [tab, setTab] = useState('upcoming')
  const [payingId, setPayingId] = useState(null)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [isCancelling, setIsCancelling] = useState(false)

  const bookings = listFrom(bookingsQuery.data, 'bookings')
  const payments = listFrom(paymentsQuery.data, 'payments')

  const upcoming = []
  const past = []
  for (const booking of bookings) {
    if (UPCOMING_STATUSES.includes(booking.status)) {
      upcoming.push(booking)
    } else {
      past.push(booking)
    }
  }
  let shown = upcoming
  if (tab === 'past') {
    shown = past
  }

  async function payAdvance(booking) {
    setPayingId(booking.id)
    try {
      const data = await api('/payments/khalti/initiate', { method: 'POST', body: { bookingId: booking.id } })
      window.location.href = data.paymentUrl
    } catch (error) {
      showToast(errorMessage(error), 'danger')
      setPayingId(null)
    }
  }

  async function confirmCancel() {
    setIsCancelling(true)
    try {
      await api('/bookings/' + cancelTarget.id + '/status', { method: 'PATCH', body: { status: 'cancelled' } })
      showToast('Booking request cancelled.', 'success')
      setCancelTarget(null)
      bookingsQuery.reload()
    } catch (error) {
      showToast(errorMessage(error), 'danger')
    } finally {
      setIsCancelling(false)
    }
  }

  return (
    <div className="dpage">
      <PageHeader
        title="My Trips"
        description="Every booking, its progress and where your payment is."
        actions={
          <Link to="/treks" className="dbtn dbtn--dark">
            Book A Trek
          </Link>
        }
      />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { value: 'upcoming', label: 'Upcoming', count: upcoming.length },
          { value: 'past', label: 'Past And Closed', count: past.length },
        ]}
      />
      <QueryState query={bookingsQuery} skeleton={<Skeleton rows={3} height={220} />}>
        {shown.length === 0 ? (
          <div className="dpanel">
            <EmptyState
              icon="trips"
              title={tab === 'upcoming' ? 'No Upcoming Trips' : 'No Past Trips'}
              body="Choose a trek or package and send a booking request. The company replies before you pay."
              action={
                <Link to="/treks" className="dbtn dbtn--dark">
                  Browse Treks
                </Link>
              }
            />
          </div>
        ) : (
          <div className="dtrips">
            {shown.map((booking) => (
              <TripCard
                key={booking.id}
                booking={booking}
                payment={paymentForBooking(booking, payments)}
                onPay={payAdvance}
                onCancel={setCancelTarget}
                isPaying={payingId === booking.id}
              />
            ))}
          </div>
        )}
      </QueryState>

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        title="Cancel This Request?"
        body="The company will be told that you no longer need this booking. No payment has been taken."
        confirmLabel="Cancel Request"
        tone="danger"
        isBusy={isCancelling}
        onConfirm={confirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  )
}
