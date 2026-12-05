// Payment pages.
// /payment/mock?pidx=   Sandbox screen used when Khalti keys are not set: clearly labelled Test Mode,
//                       "Pay" calls POST /payments/mock/complete and then verifies.
// /payment/result?pidx= Khalti return page: verifies on the server and shows success or failure.

import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Footer from '../components/Footer.jsx'
import { LoadingBlock } from '../components/page/States.jsx'
import { useNoIndex } from '../components/page/useNoIndex.js'
import { api, formatRupees } from '../lib/api.js'
import { useAuth } from '../lib/auth.jsx'
import { useSeo } from '../lib/seo.js'
import './pages.css'

const PAID_STATUSES = ['paid_held', 'release_pending', 'released']
const FAILED_STATUSES = ['failed', 'expired', 'cancelled', 'refunded']

// Finds the signed-in traveller's payment with this pidx (for the amount and booking title)
async function loadPaymentDetails(pidx) {
  try {
    const data = await api('/payments/mine')
    for (const payment of data.payments || []) {
      if (payment.pidx === pidx) {
        return payment
      }
    }
  } catch {
    return null
  }
  return null
}

function PaymentFacts({ pidx, details }) {
  return (
    <dl className="paycard__facts">
      {details && details.title && <div><dt>Booking</dt><dd>{details.title}</dd></div>}
      {details && details.amountPaisa !== undefined && <div><dt>Advance</dt><dd>{formatRupees(details.amountPaisa)}</dd></div>}
      <div><dt>Reference</dt><dd>{pidx}</dd></div>
    </dl>
  )
}

function MockPayment({ pidx }) {
  const { user, isLoading } = useAuth()
  const [details, setDetails] = useState(null)
  const [state, setState] = useState('ready')
  const [error, setError] = useState('')

  useEffect(() => {
    if (user && pidx) {
      loadPaymentDetails(pidx).then(setDetails)
    }
  }, [user, pidx])

  async function payNow() {
    setState('paying')
    setError('')
    try {
      await api('/payments/mock/complete', { method: 'POST', body: { pidx } })
      const verified = await api('/payments/khalti/verify?pidx=' + encodeURIComponent(pidx))
      if (PAID_STATUSES.includes(verified.payment.status)) {
        setState('paid')
      } else {
        setState('ready')
        setError('The payment is ' + verified.payment.status.replace('_', ' ') + '. Please try again.')
      }
    } catch (requestError) {
      setState('ready')
      setError(requestError.message)
    }
  }

  if (isLoading) {
    return <div className="paycard"><LoadingBlock label="Loading" rows={3} /></div>
  }

  if (!pidx) {
    return (
      <div className="paycard">
        <div className="paycard__icon paycard__icon--fail" aria-hidden="true">!</div>
        <h1 className="paycard__title">Payment Reference Missing</h1>
        <p className="paycard__text">Open the payment again from your booking to get a new reference.</p>
        <div className="paycard__actions"><Link to="/dashboard" className="btn btn--dark">Go to Dashboard</Link></div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="paycard">
        <span className="paycard__mode">Test Mode</span>
        <h1 className="paycard__title">Sign In to Continue</h1>
        <p className="paycard__text">This payment belongs to a traveller account. Sign in to complete it.</p>
        <div className="paycard__actions">
          <Link to={'/login?next=' + encodeURIComponent('/payment/mock?pidx=' + pidx)} className="btn btn--accent">Sign In</Link>
        </div>
      </div>
    )
  }

  if (state === 'paid') {
    return (
      <div className="paycard">
        <div className="paycard__icon" aria-hidden="true">✓</div>
        <h1 className="paycard__title">Advance Received</h1>
        <p className="paycard__text">Your test payment is complete. SubhaYatri holds the advance until your trip is marked complete.</p>
        <PaymentFacts pidx={pidx} details={details} />
        <div className="paycard__actions"><Link to="/dashboard" className="btn btn--dark">View My Bookings</Link></div>
      </div>
    )
  }

  let payLabel = 'Pay Advance'
  if (details && details.amountPaisa !== undefined) {
    payLabel = 'Pay ' + formatRupees(details.amountPaisa)
  }

  return (
    <div className="paycard">
      <span className="paycard__mode">Test Mode · No Real Money</span>
      <h1 className="paycard__title">Khalti Sandbox Payment</h1>
      <p className="paycard__text">Khalti keys are not configured, so this screen stands in for Khalti. Paying here marks the advance as received and held.</p>
      <PaymentFacts pidx={pidx} details={details} />
      {error && <p className="form__alert" role="alert" style={{ marginTop: 20 }}>{error}</p>}
      <div className="paycard__actions">
        <button type="button" className="btn btn--accent" onClick={payNow} disabled={state === 'paying'}>
          {state === 'paying' ? 'Processing…' : payLabel}
        </button>
        <Link to="/dashboard" className="btn btn--outline">Cancel</Link>
      </div>
    </div>
  )
}

function PaymentResult({ pidx, khaltiStatus }) {
  const { user, isLoading } = useAuth()
  const [payment, setPayment] = useState(null)
  const [details, setDetails] = useState(null)
  const [error, setError] = useState('')
  const [isChecking, setIsChecking] = useState(true)

  useEffect(() => {
    if (isLoading) {
      return
    }
    if (!pidx || !user) {
      setIsChecking(false)
      return
    }
    api('/payments/khalti/verify?pidx=' + encodeURIComponent(pidx))
      .then((data) => setPayment(data.payment))
      .catch((requestError) => setError(requestError.message))
      .finally(() => setIsChecking(false))
    loadPaymentDetails(pidx).then(setDetails)
  }, [isLoading, user, pidx])

  if (isLoading || isChecking) {
    return (
      <div className="paycard" role="status">
        <div className="paycard__icon paycard__icon--wait" aria-hidden="true">…</div>
        <h1 className="paycard__title">Confirming Your Payment</h1>
        <p className="paycard__text">Checking the payment with Khalti. This takes a few seconds.</p>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="paycard">
        <h1 className="paycard__title">Sign In to See This Payment</h1>
        <p className="paycard__text">Payments can only be checked by the traveller who made them.</p>
        <div className="paycard__actions">
          <Link to={'/login?next=' + encodeURIComponent('/payment/result?pidx=' + pidx)} className="btn btn--accent">Sign In</Link>
        </div>
      </div>
    )
  }

  let outcome = 'pending'
  if (payment && PAID_STATUSES.includes(payment.status)) {
    outcome = 'paid'
  } else if (error || !pidx || (payment && FAILED_STATUSES.includes(payment.status)) || khaltiStatus === 'User canceled') {
    outcome = 'failed'
  }

  if (outcome === 'paid') {
    return (
      <div className="paycard">
        <div className="paycard__icon" aria-hidden="true">✓</div>
        <h1 className="paycard__title">Advance Received</h1>
        <p className="paycard__text">Your payment is confirmed. SubhaYatri holds the advance and releases it to the partner only after your trip is complete.</p>
        <PaymentFacts pidx={pidx} details={details} />
        <div className="paycard__actions"><Link to="/dashboard" className="btn btn--dark">View My Bookings</Link></div>
      </div>
    )
  }

  if (outcome === 'failed') {
    return (
      <div className="paycard">
        <div className="paycard__icon paycard__icon--fail" aria-hidden="true">!</div>
        <h1 className="paycard__title">Payment Not Completed</h1>
        <p className="paycard__text">{error || 'The payment was cancelled or did not go through. No advance has been taken; you can try again from your dashboard.'}</p>
        {pidx && <PaymentFacts pidx={pidx} details={details} />}
        <div className="paycard__actions">
          <Link to="/dashboard" className="btn btn--dark">Go to Dashboard</Link>
          <Link to="/treks" className="btn btn--outline">Browse Treks</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="paycard">
      <div className="paycard__icon paycard__icon--wait" aria-hidden="true">…</div>
      <h1 className="paycard__title">Payment Pending</h1>
      <p className="paycard__text">Khalti has not confirmed this payment yet. Check again in a minute; nothing is charged twice.</p>
      <PaymentFacts pidx={pidx} details={details} />
      <div className="paycard__actions">
        <button type="button" className="btn btn--dark" onClick={() => window.location.reload()}>Check Again</button>
        <Link to="/dashboard" className="btn btn--outline">Go to Dashboard</Link>
      </div>
    </div>
  )
}

export default function PaymentPage() {
  const { result } = useParams()
  const [searchParams] = useSearchParams()
  const pidx = searchParams.get('pidx') || ''

  useNoIndex()
  useSeo({ title: 'Payment', description: 'Secure advance payment for a SubhaYatri booking through Khalti.', path: '/payment/' + result })

  return (
    <>
      <main className="page center-page">
        {result === 'mock' ? <MockPayment pidx={pidx} /> : <PaymentResult pidx={pidx} khaltiStatus={searchParams.get('status')} />}
      </main>
      <Footer />
    </>
  )
}
