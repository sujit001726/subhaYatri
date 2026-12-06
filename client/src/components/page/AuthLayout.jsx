// Shared layout for sign-in and registration: a slim header, the form on the left and a
// photo panel on the right that stays in view (the photo is hidden on phones).
// The site navigation is hidden on these pages so nothing sits on top of the photo.
// Also exports the text input used by both forms.

import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useReveal } from './useReveal.js'

const TRUST_POINTS = [
  'Guide licences checked by an administrator',
  'Advances held by SubhaYatri until the trip ends',
  'All prices in Nepali rupees',
]

export function AuthLayout({ image, imageAlt, captionTitle, captionText, headerLink, children }) {
  const pageRef = useRef(null)
  useReveal(pageRef)

  return (
    <main className="auth" ref={pageRef}>
      <div className="auth__panel">
        <header className="auth__top">
          <Link to="/" className="nav__logo">Subha<span>Yatri</span></Link>
          {headerLink}
        </header>

        <div className="auth__inner">{children}</div>

        <p className="auth__foot">
          <Link to="/">Back to Home</Link>
          <span aria-hidden="true">·</span>
          <Link to="/treks">Browse Treks</Link>
        </p>
      </div>

      <figure className="auth__visual">
        <img src={image} alt={imageAlt} />
        <figcaption className="auth__caption">
          <strong>{captionTitle}</strong>
          <span>{captionText}</span>
          <ul className="auth__points">
            {TRUST_POINTS.map((point) => <li key={point}>{point}</li>)}
          </ul>
        </figcaption>
      </figure>
    </main>
  )
}

export function TextInput({ id, label, hint, type = 'text', value, onChange, error, autoComplete, placeholder, required = true }) {
  const [isPasswordShown, setIsPasswordShown] = useState(false)

  let className = 'input'
  if (error) {
    className = 'input has-error'
  }

  // Password fields get a Show / Hide button
  const isPassword = type === 'password'
  let inputType = type
  if (isPassword && isPasswordShown) {
    inputType = 'text'
  }
  return (
    <div className={className}>
      <label className="input__label" htmlFor={id}>
        {label} {hint && <small>{hint}</small>}
      </label>
      <div className="input__box">
        <input
          id={id}
          type={inputType}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          placeholder={placeholder}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? id + '-error' : undefined}
        />
        {isPassword && (
          <button type="button" className="input__toggle" onClick={() => setIsPasswordShown(!isPasswordShown)}
            aria-label={isPasswordShown ? 'Hide password' : 'Show password'}>
            {isPasswordShown ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
      {error && <span className="input__error" id={id + '-error'}>{error}</span>}
    </div>
  )
}
