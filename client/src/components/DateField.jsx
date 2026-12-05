// Date field with a pop-up calendar.
// Past days are disabled, today has a dot, and the chosen day is highlighted.
// Clicking outside or pressing Escape closes the calendar.

import { useEffect, useRef, useState } from 'react'

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const ROOM_NEEDED_BELOW = 420

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function isSameDay(first, second) {
  if (!first || !second) {
    return false
  }
  return first.getTime() === second.getTime()
}

function formatDate(date) {
  return date.getDate() + ' ' + SHORT_MONTHS[date.getMonth()] + ' ' + date.getFullYear()
}

// Returns the cells for one month: null for the empty cells before day 1, then each date
function getMonthCells(year, month) {
  const cells = []
  const firstDay = new Date(year, month, 1)
  // getDay() starts the week on Sunday; this shifts it so Monday is first
  const emptyCells = (firstDay.getDay() + 6) % 7
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  for (let index = 0; index < emptyCells; index++) {
    cells.push(null)
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(new Date(year, month, day))
  }
  return cells
}

export default function DateField({ label, icon }) {
  const today = startOfDay(new Date())
  const fieldRef = useRef(null)
  const [isOpen, setIsOpen] = useState(false)
  const [opensUp, setOpensUp] = useState(false)
  const [selectedDate, setSelectedDate] = useState(null)
  const [viewMonth, setViewMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1))

  // Close when clicking anywhere outside the field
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
    setOpensUp(roomBelow < ROOM_NEEDED_BELOW)
    setIsOpen(!isOpen)
  }

  function showPreviousMonth() {
    setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))
  }

  function showNextMonth() {
    setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))
  }

  function chooseDate(date) {
    setSelectedDate(date)
    setIsOpen(false)
  }

  function clearDate() {
    setSelectedDate(null)
  }

  const isCurrentMonth = viewMonth.getFullYear() === today.getFullYear() && viewMonth.getMonth() === today.getMonth()
  const cells = getMonthCells(viewMonth.getFullYear(), viewMonth.getMonth())

  let valueText = 'Add date'
  let valueClass = 'field__value is-empty'
  if (selectedDate) {
    valueText = formatDate(selectedDate)
    valueClass = 'field__value'
  }

  let calendarClass = 'calendar'
  if (opensUp) {
    calendarClass = 'calendar calendar--up'
  }

  return (
    <div className="field" ref={fieldRef}>
      <button type="button" className="field__trigger" aria-haspopup="dialog" aria-expanded={isOpen} onClick={toggleCalendar}>
        <span className="field__label">{icon}{label}</span>
        <span className={valueClass}>{valueText}</span>
      </button>

      {isOpen && (
        <div className={calendarClass} role="dialog" aria-label={'Choose ' + label.toLowerCase()}>
          <div className="calendar__head">
            <button type="button" onClick={showPreviousMonth} disabled={isCurrentMonth} aria-label="Previous month">‹</button>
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
              if (isSameDay(date, selectedDate)) {
                dayClass = dayClass + ' is-selected'
              }

              return (
                <button
                  type="button"
                  key={date.getTime()}
                  className={dayClass}
                  disabled={date < today}
                  aria-label={formatDate(date)}
                  aria-pressed={isSameDay(date, selectedDate)}
                  onClick={() => chooseDate(date)}
                >
                  {date.getDate()}
                </button>
              )
            })}
          </div>

          <div className="calendar__foot">
            <span>Best seasons: Mar – May, Oct – Nov</span>
            <button type="button" onClick={clearDate}>Clear</button>
          </div>
        </div>
      )}
    </div>
  )
}
