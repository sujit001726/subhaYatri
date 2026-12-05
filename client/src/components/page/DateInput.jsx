// Controlled date field with the same pop-up calendar look as the home page search.
// Props: label, icon, value (Date or null), onChange(date), minDate, hint, error.

import { useEffect, useRef, useState } from 'react'
import { formatDate } from './format.js'

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const ROOM_NEEDED_BELOW = 420

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function isSameDay(first, second) {
  if (!first || !second) {
    return false
  }
  return startOfDay(first).getTime() === startOfDay(second).getTime()
}

function getMonthCells(year, month) {
  const cells = []
  const emptyCells = (new Date(year, month, 1).getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  for (let index = 0; index < emptyCells; index++) {
    cells.push(null)
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(new Date(year, month, day))
  }
  return cells
}

export default function DateInput({ label, icon, value, onChange, minDate, hint = 'Best seasons: Mar – May, Oct – Nov', error }) {
  const today = startOfDay(new Date())
  let earliest = today
  if (minDate && startOfDay(minDate) > today) {
    earliest = startOfDay(minDate)
  }

  const fieldRef = useRef(null)
  const [isOpen, setIsOpen] = useState(false)
  const [opensUp, setOpensUp] = useState(false)
  const [viewMonth, setViewMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1))

  useEffect(() => {
    if (!isOpen) {
      return
    }
    function handleOutsideClick(event) {
      if (!fieldRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    function handleEscape(event) {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen])

  function toggleCalendar(event) {
    const box = event.currentTarget.getBoundingClientRect()
    const roomBelow = window.innerHeight - box.bottom
    setOpensUp(roomBelow < ROOM_NEEDED_BELOW && box.top > ROOM_NEEDED_BELOW)
    if (!isOpen) {
      let shown = earliest
      if (value) {
        shown = value
      }
      setViewMonth(new Date(shown.getFullYear(), shown.getMonth(), 1))
    }
    setIsOpen(!isOpen)
  }

  function showPreviousMonth() {
    setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))
  }

  function showNextMonth() {
    setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))
  }

  function chooseDate(date) {
    onChange(date)
    setIsOpen(false)
  }

  const isFirstMonth = viewMonth.getFullYear() === earliest.getFullYear() && viewMonth.getMonth() === earliest.getMonth()
  const cells = getMonthCells(viewMonth.getFullYear(), viewMonth.getMonth())

  let fieldClass = 'field'
  if (error) {
    fieldClass = 'field has-error'
  }
  let valueText = 'Add date'
  let valueClass = 'field__value is-empty'
  if (value) {
    valueText = formatDate(value)
    valueClass = 'field__value'
  }

  return (
    <div className={fieldClass} ref={fieldRef}>
      <button type="button" className="field__trigger" aria-haspopup="dialog" aria-expanded={isOpen} onClick={toggleCalendar}>
        <span className="field__label">{icon}{label}</span>
        <span className={valueClass}>{valueText}</span>
      </button>
      {error && <span className="field__error">{error}</span>}

      {isOpen && (
        <div className={opensUp ? 'calendar calendar--up' : 'calendar'} role="dialog" aria-label={'Choose ' + label.toLowerCase()}>
          <div className="calendar__head">
            <button type="button" onClick={showPreviousMonth} disabled={isFirstMonth} aria-label="Previous month">‹</button>
            <strong>{MONTH_NAMES[viewMonth.getMonth()]} {viewMonth.getFullYear()}</strong>
            <button type="button" onClick={showNextMonth} aria-label="Next month">›</button>
          </div>
          <div className="calendar__grid">
            {WEEKDAYS.map((weekday) => <span className="calendar__weekday" key={weekday}>{weekday}</span>)}
            {cells.map((date, index) => {
              if (date === null) {
                return <span key={'empty-' + index} />
              }
              let dayClass = 'calendar__day'
              if (isSameDay(date, today)) {
                dayClass = dayClass + ' is-today'
              }
              if (isSameDay(date, value)) {
                dayClass = dayClass + ' is-selected'
              }
              return (
                <button
                  type="button"
                  key={date.getTime()}
                  className={dayClass}
                  disabled={date < earliest}
                  aria-label={formatDate(date)}
                  aria-pressed={isSameDay(date, value)}
                  onClick={() => chooseDate(date)}
                >
                  {date.getDate()}
                </button>
              )
            })}
          </div>
          <div className="calendar__foot">
            <span>{hint}</span>
            <button type="button" onClick={() => chooseDate(null)}>Clear</button>
          </div>
        </div>
      )}
    </div>
  )
}
