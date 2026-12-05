// Sign-in page (/login). After signing in the visitor goes to ?next= (an in-site path) or /dashboard.

import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AuthLayout, TextInput } from '../components/page/AuthLayout.jsx'
import { safeNextPath } from '../components/page/format.js'
import { useNoIndex } from '../components/page/useNoIndex.js'
import { useAuth } from '../lib/auth.jsx'
import { useSeo } from '../lib/seo.js'
import './pages.css'

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [isSending, setIsSending] = useState(false)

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

  return (
    <AuthLayout
      image="/images/guide.jpg"
      imageAlt="Trekker with a backpack crossing a snow-covered ridge"
      captionTitle="Protected From First Enquiry to Last Day"
      captionText="Advances are held by SubhaYatri until your trip is complete."
    >
      <p className="eyebrow eyebrow--dark reveal">Welcome Back</p>
      <h1 className="auth__title reveal">Sign In to SubhaYatri</h1>
      <p className="auth__lead reveal">Manage bookings, payments, saved itineraries and live tracking.</p>

      <form className="form reveal" onSubmit={handleSubmit} noValidate>
        {error && <p className="form__alert" role="alert">{error}</p>}
        <TextInput id="login-email" label="Email" type="email" value={email} onChange={setEmail} error={fieldErrors.email} autoComplete="email" placeholder="you@example.com" />
        <TextInput id="login-password" label="Password" type="password" value={password} onChange={setPassword} error={fieldErrors.password} autoComplete="current-password" />
        <button type="submit" className="btn btn--accent form__submit" disabled={isSending}>
          {isSending ? 'Signing In…' : 'Sign In'}
        </button>
      </form>

      <p className="auth__alt reveal">New to SubhaYatri? <Link to={'/register' + (searchParams.get('next') ? '?next=' + encodeURIComponent(nextPath) : '')}>Create an account</Link></p>
    </AuthLayout>
  )
}
