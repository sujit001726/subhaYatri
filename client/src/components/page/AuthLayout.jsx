// Shared layout for sign-in and registration: the form on the left, a photo panel on the right
// (the photo is hidden on phones). Also exports the text input used by both forms.

import { useRef } from 'react'
import Footer from '../Footer.jsx'
import { useReveal } from './useReveal.js'

export function AuthLayout({ image, imageAlt, captionTitle, captionText, children }) {
  const pageRef = useRef(null)
  useReveal(pageRef)

  return (
    <>
    <main className="auth" ref={pageRef}>
      <div className="auth__panel">
        <div className="auth__inner">{children}</div>
      </div>
      <figure className="auth__visual">
        <img src={image} alt={imageAlt} />
        <figcaption className="auth__caption glass">
          <strong>{captionTitle}</strong>
          <span>{captionText}</span>
        </figcaption>
      </figure>
    </main>
    <Footer />
    </>
  )
}

export function TextInput({ id, label, hint, type = 'text', value, onChange, error, autoComplete, placeholder, required = true }) {
  let className = 'input'
  if (error) {
    className = 'input has-error'
  }
  return (
    <div className={className}>
      <label className="input__label" htmlFor={id}>
        {label} {hint && <small>{hint}</small>}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? id + '-error' : undefined}
      />
      {error && <span className="input__error" id={id + '-error'}>{error}</span>}
    </div>
  )
}
