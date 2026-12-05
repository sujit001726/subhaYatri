// Booking flow shared by the trek, package and hotel pages.
// 1. Not signed in -> go to /login and come back.  2. POST /bookings.
// 3. Show the booking; once the partner accepts it, a "Pay Advance" button -> POST /payments/khalti/initiate -> Khalti (or the test-mode page).

import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api, formatRupees } from '../../lib/api.js'
import { useAuth } from '../../lib/auth.jsx'
import { formatDate } from './format.js'

export function useBooking() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [booking, setBooking] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isPaying, setIsPaying] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  // Returns false (and redirects) when the visitor cannot book yet
  function checkCanBook() {
    if (!user) {
      const next = location.pathname + '#book'
      navigate('/login?next=' + encodeURIComponent(next))
      return false
    }
    if (user.role !== 'traveller') {
      setError('Bookings are made from a traveller account. You are signed in as a ' + user.role + '.')
      return false
    }
    return true
  }

  async function createBooking(body) {
    setError('')
    setFieldErrors({})
    if (!checkCanBook()) {
      return
    }
    setIsSaving(true)
    try {
      const data = await api('/bookings', { method: 'POST', body })
      let created = data.booking
      if (!created) {
        created = data
      }
      setBooking(created)
    } catch (requestError) {
      if (requestError.status === 401) {
        checkCanBook()
        return
      }
      setError(requestError.message)
      setFieldErrors(requestError.fields || {})
    } finally {
      setIsSaving(false)
    }
  }

  async function payAdvance() {
    setError('')
    setIsPaying(true)
    try {
      const data = await api('/payments/khalti/initiate', { method: 'POST', body: { bookingId: booking.id } })
      window.location.assign(data.paymentUrl)
    } catch (requestError) {
      setError(requestError.message)
      setIsPaying(false)
    }
  }

  return { user, booking, isSaving, isPaying, error, fieldErrors, createBooking, payAdvance }
}

// Card shown once the booking exists: reference, dates, total, advance and the pay button
export function BookingConfirmation({ booking, isPaying, onPay, error }) {
  let total = booking.totalPaisa
  if (total === undefined) {
    total = booking.totalAmountPaisa
  }
  let advance = booking.advancePaisa
  if (advance === undefined) {
    advance = Math.round(Number(total || 0) * 0.3)
  }

  // The server accepts payment only once the partner has accepted the request
  const isAccepted = booking.status === 'accepted'

  return (
    <div className="confirm" role="status" aria-live="polite">
      <p className="confirm__label">{isAccepted ? 'Booking Confirmed' : 'Booking Requested'}</p>
      <p className="confirm__ref">Reference SY-{String(booking.id).padStart(5, '0')}</p>
      <dl className="confirm__facts">
        {booking.startDate && <div><dt>Dates</dt><dd>{formatDate(booking.startDate)} – {formatDate(booking.endDate)}</dd></div>}
        {booking.travellers && <div><dt>Travellers</dt><dd>{booking.travellers}</dd></div>}
        {total !== undefined && <div><dt>Total</dt><dd>{formatRupees(total)}</dd></div>}
        <div><dt>Advance (30%)</dt><dd className="confirm__advance">{formatRupees(advance)}</dd></div>
      </dl>
      {isAccepted ? (
        <button type="button" className="btn btn--accent confirm__pay" onClick={onPay} disabled={isPaying}>
          {isPaying ? 'Opening Khalti…' : 'Pay Advance With Khalti'}
        </button>
      ) : (
        <>
          <p className="confirm__wait">Waiting for the partner to confirm availability. You will be notified, and the advance can then be paid from your dashboard.</p>
          <Link to="/dashboard" className="btn btn--light confirm__pay">Go to My Bookings</Link>
        </>
      )}
      {error && <p className="form-error">{error}</p>}
      <p className="confirm__note">The advance is held by SubhaYatri and released to the partner only after your trip is marked complete.</p>
    </div>
  )
}
