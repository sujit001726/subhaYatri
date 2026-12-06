// Registration (/register) for travellers, guides and businesses.
// Businesses add company details and choose the services they run; each service unlocks
// its dashboard module after an administrator approves it.

import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AuthLayout, TextInput } from '../components/page/AuthLayout.jsx'
import { safeNextPath } from '../components/page/format.js'
import { useNoIndex } from '../components/page/useNoIndex.js'
import { useAuth } from '../lib/auth.jsx'
import { useSeo } from '../lib/seo.js'
import './pages.css'

const PASSWORD_MIN_LENGTH = 8

const ROLES = [
  { value: 'traveller', label: 'Traveller' },
  { value: 'guide', label: 'Guide' },
  { value: 'business', label: 'Business' },
]

const ROLE_LEADS = {
  traveller: 'Book treks, packages and hotels with protected payments and live family tracking.',
  guide: 'Upload your licence for verification, then receive trek assignments from partner companies.',
  business: 'List what you run. Each service unlocks its dashboard module once an administrator approves it.',
}

const SERVICES = [
  { value: 'trekking', title: 'Trekking', text: 'Offer treks at your own price and assign verified guides.' },
  { value: 'tours', title: 'Tour Packages', text: 'Publish holiday packages such as pilgrimages and city tours.' },
  { value: 'hotel', title: 'Hotel', text: 'List properties and room types with nightly rates.' },
]

const EMPTY_FORM = {
  fullName: '', email: '', password: '', phone: '', country: '',
  companyName: '', registrationNo: '', panNo: '', address: '',
}

export default function RegisterPage() {
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [role, setRole] = useState('traveller')
  const [form, setForm] = useState(EMPTY_FORM)
  const [services, setServices] = useState([])
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [isSending, setIsSending] = useState(false)

  let nextPath = safeNextPath(searchParams.get('next'))
  if (!nextPath) {
    nextPath = '/dashboard'
  }

  useNoIndex()
  useSeo({
    title: 'Create an Account',
    description: 'Register on SubhaYatri as a traveller, a licensed trekking guide or a travel business offering treks, tour packages or hotels in Nepal.',
    path: '/register',
  })

  useEffect(() => {
    if (user && !isSending) {
      navigate('/dashboard', { replace: true })
    }
  }, [user])

  function updateField(name, value) {
    setForm({ ...form, [name]: value })
  }

  function toggleService(service) {
    if (services.includes(service)) {
      setServices(services.filter((item) => item !== service))
    } else {
      setServices([...services, service])
    }
  }

  function checkForm() {
    const errors = {}
    if (form.fullName.trim().length < 2) {
      errors.fullName = 'Enter your full name.'
    }
    if (!form.email.includes('@')) {
      errors.email = 'Enter a valid email address.'
    }
    if (form.password.length < PASSWORD_MIN_LENGTH) {
      errors.password = 'Use at least ' + PASSWORD_MIN_LENGTH + ' characters.'
    }
    if (role === 'business') {
      if (form.companyName.trim() === '') {
        errors.companyName = 'Enter the registered company name.'
      }
      if (form.registrationNo.trim() === '') {
        errors.registrationNo = 'Enter the company registration number.'
      }
      if (services.length === 0) {
        errors.services = 'Choose at least one service you run.'
      }
    }
    return errors
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const errors = checkForm()
    setFieldErrors(errors)
    setError('')
    if (Object.keys(errors).length > 0) {
      setError('Please fix the highlighted fields.')
      return
    }

    const body = {
      role,
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      password: form.password,
      phone: form.phone.trim(),
      country: form.country.trim(),
    }
    if (role === 'business') {
      body.companyName = form.companyName.trim()
      body.registrationNo = form.registrationNo.trim()
      body.panNo = form.panNo.trim()
      body.address = form.address.trim()
      body.services = services
    }

    setIsSending(true)
    try {
      await register(body)
      navigate(role === 'traveller' ? nextPath : '/dashboard', { replace: true })
    } catch (requestError) {
      setError(requestError.message)
      setFieldErrors(requestError.fields || {})
      setIsSending(false)
    }
  }

  let roleIndex = 0
  for (let index = 0; index < ROLES.length; index++) {
    if (ROLES[index].value === role) {
      roleIndex = index
    }
  }

  return (
    <AuthLayout
      image="/images/annapurna.jpg"
      imageAlt="Annapurna peaks above the trail"
      captionTitle="Verified People on Every Trail"
      captionText="Travellers can book straight away. Guides and businesses start after a quick review."
      headerLink={<Link to="/login" className="auth__switch">Sign In</Link>}
    >
      <p className="eyebrow eyebrow--dark reveal">Create an Account</p>
      <h1 className="auth__title reveal">Join SubhaYatri</h1>
      <p className="auth__lead reveal">{ROLE_LEADS[role]}</p>

      <div className="finder__tabs reveal" role="tablist" aria-label="Account type" style={{ '--tab-index': roleIndex }}>
        <span className="finder__indicator" aria-hidden="true" />
        {ROLES.map((item) => (
          <button key={item.value} type="button" role="tab" aria-selected={role === item.value}
            className={role === item.value ? 'finder__tab is-active' : 'finder__tab'} onClick={() => setRole(item.value)}>
            {item.label}
          </button>
        ))}
      </div>

      <form className="form reveal" onSubmit={handleSubmit} noValidate>
        {error && <p className="form__alert" role="alert">{error}</p>}
        <TextInput id="reg-name" label="Full name" value={form.fullName} onChange={(value) => updateField('fullName', value)} error={fieldErrors.fullName} autoComplete="name" />
        <TextInput id="reg-email" label="Email" type="email" value={form.email} onChange={(value) => updateField('email', value)} error={fieldErrors.email} autoComplete="email" placeholder="you@example.com" />
        <TextInput id="reg-password" label="Password" hint="(at least 8 characters)" type="password" value={form.password} onChange={(value) => updateField('password', value)} error={fieldErrors.password} autoComplete="new-password" />
        <div className="form__row">
          <TextInput id="reg-phone" label="Phone" hint="(optional)" type="tel" value={form.phone} onChange={(value) => updateField('phone', value)} error={fieldErrors.phone} autoComplete="tel" required={false} />
          <TextInput id="reg-country" label="Country" hint="(optional)" value={form.country} onChange={(value) => updateField('country', value)} error={fieldErrors.country} autoComplete="country-name" required={false} />
        </div>

        {role === 'business' && (
          <fieldset className="form__fieldset">
            <legend className="form__legend">Company Details</legend>
            <TextInput id="reg-company" label="Registered company name" value={form.companyName} onChange={(value) => updateField('companyName', value)} error={fieldErrors.companyName} autoComplete="organization" />
            <div className="form__row">
              <TextInput id="reg-regno" label="Registration number" value={form.registrationNo} onChange={(value) => updateField('registrationNo', value)} error={fieldErrors.registrationNo} />
              <TextInput id="reg-pan" label="PAN" hint="(optional)" value={form.panNo} onChange={(value) => updateField('panNo', value)} error={fieldErrors.panNo} required={false} />
            </div>
            <TextInput id="reg-address" label="Address" hint="(optional)" value={form.address} onChange={(value) => updateField('address', value)} error={fieldErrors.address} autoComplete="street-address" required={false} placeholder="Thamel, Kathmandu" />

            <div className="input">
              <span className="input__label" id="services-label">Services you run</span>
              <div className="service-cards" role="group" aria-labelledby="services-label">
                {SERVICES.map((service) => {
                  const isChecked = services.includes(service.value)
                  return (
                    <label key={service.value} className={isChecked ? 'service-card is-checked' : 'service-card'}>
                      <input type="checkbox" checked={isChecked} onChange={() => toggleService(service.value)} />
                      <strong>{service.title}</strong>
                      <span>{service.text}</span>
                    </label>
                  )
                })}
              </div>
              {fieldErrors.services && <span className="input__error">{fieldErrors.services}</span>}
              <p className="form__hint">Each service is reviewed by an administrator. Its dashboard module unlocks once approved; you can request more services later.</p>
            </div>
          </fieldset>
        )}

        <button type="submit" className="btn btn--accent form__submit" disabled={isSending}>
          {isSending ? 'Creating Account…' : 'Create Account'}
        </button>
      </form>

      <p className="auth__alt reveal">Already registered? <Link to="/login">Sign in</Link></p>
    </AuthLayout>
  )
}
