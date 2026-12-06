// Sign-in page (/login). After signing in the visitor goes to ?next= (an in-site path) or /dashboard.
// When the server has DEMO_LOGIN=true, one-click buttons sign in the seeded demo accounts (local testing).

import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AuthLayout, TextInput } from '../components/page/AuthLayout.jsx'
import { safeNextPath } from '../components/page/format.js'
import { useNoIndex } from '../components/page/useNoIndex.js'
import { useAuth } from '../lib/auth.jsx'
import { api } from '../lib/api.js'
import { useSeo } from '../lib/seo.js'
import './pages.css'

export default function LoginPage() {
  const { user, login, demoLogin } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [isSending, setIsSending] = useState(false)
  const [demoAccounts, setDemoAccounts] = useState([])
  const [demoLoading, setDemoLoading] = useState('')

  let nextPath = safeNextPath(searchParams.get('next'))
  if (!nextPath) {
    nextPath = '/dashboard'
  }

  useNoIndex()
  useSeo({
    title: 'Sign In',
    description: 'Sign in to SubhaYatri to manage bookings, payments, saved itineraries and live trek tracking.',
    path: '/login',
  })

  // Already signed in: skip the form
  useEffect(() => {
    if (user) {
      navigate(nextPath, { replace: true })
    }
  }, [user])

  // Ask the server whether demo sign-in is turned on; it returns an empty list when it is off
  useEffect(() => {
    api('/auth/demo-accounts')
      .then((data) => setDemoAccounts(data.accounts))
      .catch(() => setDemoAccounts([]))
  }, [])

  async function signInAsDemo(accountKey) {
    setError('')
    setDemoLoading(accountKey)
    try {
      await demoLogin(accountKey)
      navigate(nextPath, { replace: true })
    } catch (requestError) {
      setError(requestError.message)
      setDemoLoading('')
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const errors = {}
    if (!email.includes('@')) {
      errors.email = 'Enter your email address.'
    }
    if (password === '') {
      errors.password = 'Enter your password.'
    }
    setFieldErrors(errors)
    setError('')
    if (Object.keys(errors).length > 0) {
      return
    }

    setIsSending(true)
    try {
      await login(email.trim(), password)
      navigate(nextPath, { replace: true })
    } catch (requestError) {
      setError(requestError.message)
      setFieldErrors(requestError.fields || {})
      setIsSending(false)
    }
  }

  let registerPath = '/register'
  if (searchParams.get('next')) {
    registerPath = '/register?next=' + encodeURIComponent(nextPath)
  }

  return (
    <AuthLayout
      image="/images/guide.jpg"
      imageAlt="Trekker with a backpack crossing a snow-covered ridge"
      captionTitle="Protected From First Enquiry to Last Day"
      captionText="Treks, tour packages and hotels across Nepal, booked with verified partners."
      headerLink={<Link to={registerPath} className="auth__switch">Create Account</Link>}
    >
      <p className="eyebrow eyebrow--dark reveal">Welcome Back</p>
      <h1 className="auth__title reveal">Sign In</h1>
      <p className="auth__lead reveal">Manage bookings, payments, saved itineraries and live tracking.</p>

      <form className="form reveal" onSubmit={handleSubmit} noValidate>
        {error && <p className="form__alert" role="alert">{error}</p>}
        <TextInput id="login-email" label="Email" type="email" value={email} onChange={setEmail} error={fieldErrors.email} autoComplete="email" placeholder="you@example.com" />
        <TextInput id="login-password" label="Password" type="password" value={password} onChange={setPassword} error={fieldErrors.password} autoComplete="current-password" />
        <button type="submit" className="btn btn--accent form__submit" disabled={isSending}>
          {isSending ? 'Signing In…' : 'Sign In'}
        </button>
      </form>

      {demoAccounts.length > 0 && (
        <section className="demo reveal" aria-labelledby="demo-title">
          <p className="demo__divider" id="demo-title"><span>Quick Demo Sign-In</span></p>
          <div className="demo__grid">
            {demoAccounts.map((account) => (
              <button key={account.key} type="button" className="demo__card" onClick={() => signInAsDemo(account.key)} disabled={demoLoading !== ''}>
                <span className={'demo__badge demo__badge--' + account.key} aria-hidden="true">{account.label[0]}</span>
                <span className="demo__text">
                  <strong>{demoLoading === account.key ? 'Signing In…' : account.label}</strong>
                  <small>{account.text}</small>
                </span>
              </button>
            ))}
          </div>
          <p className="demo__note">Local testing only. No password needed.</p>
        </section>
      )}

      <p className="auth__alt reveal">New to SubhaYatri? <Link to={registerPath}>Create an account</Link></p>
    </AuthLayout>
  )
}
