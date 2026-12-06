// Form pieces for the light search and booking bars: a dropdown field and a number stepper,
// both styled like the home page search fields, plus the small line icons used in labels.
// The dropdown is custom (not the browser's own list) so it matches the calendar and search suggestions.

import { useEffect, useRef, useState } from 'react'

// "Everest Base Camp · 14 days" shows as a name with a smaller detail on the right
function splitLabel(label) {
  const parts = label.split(' · ')
  return { name: parts[0], detail: parts.slice(1).join(' · ') }
}

// placeholder (optional) is shown while nothing is chosen, for example "Choose a trek"
export function SelectField({ label, icon, value, onChange, options, error, id, placeholder }) {
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const fieldRef = useRef(null)
  const listId = id + '-list'

  let selectedIndex = options.findIndex((option) => option.value === value)
  if (selectedIndex === -1 && !placeholder) {
    selectedIndex = 0
  }
  const selected = options[selectedIndex]

  // Close when clicking anywhere outside the field
  useEffect(() => {
    if (!isOpen) {
      return
    }
    function closeOnOutsideClick(event) {
      if (fieldRef.current && !fieldRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    return () => document.removeEventListener('mousedown', closeOnOutsideClick)
  }, [isOpen])

  function openList() {
    setActiveIndex(Math.max(selectedIndex, 0))
    setIsOpen(true)
  }

  function choose(option) {
    onChange(option.value)
    setIsOpen(false)
  }

  function handleKeyDown(event) {
    if (!isOpen) {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        openList()
      }
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((activeIndex + 1) % options.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex(activeIndex <= 0 ? options.length - 1 : activeIndex - 1)
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      choose(options[activeIndex])
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      setIsOpen(false)
    }
  }

  let fieldClass = 'field field--select'
  if (error) {
    fieldClass = fieldClass + ' has-error'
  }
  if (isOpen) {
    fieldClass = fieldClass + ' is-open'
  }

  // Nothing chosen yet: show the placeholder in a lighter colour
  let valueClass = 'field__value'
  let valueText = ''
  if (selected) {
    valueText = splitLabel(selected.label).name
  } else {
    valueClass = 'field__value is-empty'
    valueText = placeholder
  }

  return (
    <div className={fieldClass} ref={fieldRef}>
      <button
        type="button"
        id={id}
        className="field__trigger"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listId}
        onClick={() => (isOpen ? setIsOpen(false) : openList())}
        onKeyDown={handleKeyDown}
      >
        <span className="field__label">{icon}{label}</span>
        <span className={valueClass}>{valueText}</span>
      </button>
      <span className="field__chevron" aria-hidden="true" />
      {error && <span className="field__error">{error}</span>}

      {isOpen && (
        <ul className="dropdown" id={listId} role="listbox" aria-label={label}>
          {options.map((option, index) => {
            const parts = splitLabel(option.label)
            let itemClass = 'dropdown__item'
            if (index === activeIndex) {
              itemClass = itemClass + ' is-active'
            }
            if (option.value === value) {
              itemClass = itemClass + ' is-selected'
            }
            return (
              <li
                key={option.value}
                role="option"
                aria-selected={option.value === value}
                className={itemClass}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(option)}
              >
                <span className="dropdown__name">{parts.name}</span>
                {parts.detail && <span className="dropdown__detail">{parts.detail}</span>}
                <span className="dropdown__check" aria-hidden="true" />
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export function Stepper({ label, icon, value, onChange, min = 1, max = 20 }) {
  function change(step) {
    const next = value + step
    if (next >= min && next <= max) {
      onChange(next)
    }
  }
  return (
    <div className="field field--stepper">
      <span className="field__label">{icon}{label}</span>
      <div className="stepper">
        <button type="button" onClick={() => change(-1)} disabled={value <= min} aria-label={'Fewer ' + label.toLowerCase()}>−</button>
        <output aria-live="polite">{value}</output>
        <button type="button" onClick={() => change(1)} disabled={value >= max} aria-label={'More ' + label.toLowerCase()}>+</button>
      </div>
    </div>
  )
}

// Line icons for field labels (the stroke colour comes from .field__label svg)
export const ICONS = {
  search: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>,
  pin: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>,
  mountain: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20l6.5-11 4 6.5 2.5-4L21 20z" /></svg>,
  calendar: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>,
  clock: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>,
  wallet: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="3" /><path d="M16 12.5h2M3 9.5h18" /></svg>,
  people: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.5" r="3.2" /><path d="M3.5 19c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5" /><path d="M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.3c1.6.6 2.6 2.2 3 4.7" /></svg>,
  flag: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></svg>,
  bed: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18V7M3 13h18v5M21 13a3 3 0 0 0-3-3h-7v3" /><circle cx="7" cy="10.5" r="1.6" /></svg>,
  tag: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 12.5V4.5h8l9 9-8 8z" /><circle cx="8" cy="9" r="1.5" /></svg>,
}
