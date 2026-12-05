// Search input with a suggestion list built from treks, tour packages and hotels.
// Typing filters the list; arrow keys move through it, Enter picks, Escape closes.
// The list opens upwards when there is not enough room below the field.

import { useId, useState } from 'react'
import { treks, packages, hotels } from '../data.js'

const MAX_RESULTS = 6
const POPULAR_PER_KIND = 2
const ROOM_NEEDED_BELOW = 380

function buildSuggestions() {
  const list = []
  for (const trek of treks) {
    list.push({ id: 'trek-' + trek.slug, name: trek.name, kind: 'Trek', meta: trek.region + ' · ' + trek.days + ' days', image: trek.image })
  }
  for (const item of packages) {
    list.push({ id: 'package-' + item.name, name: item.name, kind: 'Package', meta: item.route + ' · ' + item.duration, image: item.image })
  }
  for (const hotel of hotels) {
    list.push({ id: 'hotel-' + hotel.name, name: hotel.name, kind: 'Hotel', meta: hotel.town + ' · Rs ' + hotel.price + ' / night', image: hotel.image })
  }
  return list
}

const ALL_SUGGESTIONS = buildSuggestions()

// With an empty box, show a mix of every kind, the current tab's kind first
function getPopular(preferredKind) {
  const preferred = []
  const others = []
  const countByKind = {}

  for (const item of ALL_SUGGESTIONS) {
    const count = countByKind[item.kind] || 0
    if (count >= POPULAR_PER_KIND) {
      continue
    }
    countByKind[item.kind] = count + 1
    if (item.kind === preferredKind) {
      preferred.push(item)
    } else {
      others.push(item)
    }
  }
  return preferred.concat(others)
}

function findSuggestions(query, preferredKind) {
  const text = query.trim().toLowerCase()
  if (text === '') {
    return getPopular(preferredKind)
  }

  const preferred = []
  const others = []
  for (const item of ALL_SUGGESTIONS) {
    const isMatch = item.name.toLowerCase().includes(text) || item.meta.toLowerCase().includes(text)
    if (!isMatch) {
      continue
    }
    if (item.kind === preferredKind) {
      preferred.push(item)
    } else {
      others.push(item)
    }
  }
  return preferred.concat(others).slice(0, MAX_RESULTS)
}

// Show the typed part of the name in the accent colour
function HighlightedName({ name, query }) {
  const text = query.trim().toLowerCase()
  const start = name.toLowerCase().indexOf(text)
  if (text === '' || start === -1) {
    return name
  }

  const end = start + text.length
  return (
    <>
      {name.slice(0, start)}
      <mark>{name.slice(start, end)}</mark>
      {name.slice(end)}
    </>
  )
}

export default function SearchField({ label, placeholder, icon, preferredKind }) {
  const [value, setValue] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [opensUp, setOpensUp] = useState(false)
  const inputId = useId()
  const listId = inputId + '-list'

  const results = findSuggestions(value, preferredKind)

  function openList(event) {
    const box = event.currentTarget.getBoundingClientRect()
    const roomBelow = window.innerHeight - box.bottom
    setOpensUp(roomBelow < ROOM_NEEDED_BELOW)
    setIsOpen(true)
  }

  function handleChange(event) {
    setValue(event.target.value)
    setActiveIndex(-1)
    setIsOpen(true)
  }

  function choose(item) {
    setValue(item.name)
    setIsOpen(false)
  }

  function handleKeyDown(event) {
    if (!isOpen || results.length === 0) {
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((activeIndex + 1) % results.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex(activeIndex <= 0 ? results.length - 1 : activeIndex - 1)
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault()
      choose(results[activeIndex])
    } else if (event.key === 'Escape') {
      setIsOpen(false)
    }
  }

  let listClass = 'suggest'
  if (opensUp) {
    listClass = 'suggest suggest--up'
  }

  let activeOptionId
  if (activeIndex >= 0) {
    activeOptionId = listId + '-' + activeIndex
  }

  return (
    <div className="field">
      <label className="field__label" htmlFor={inputId}>{icon}{label}</label>
      <input
        id={inputId}
        name="q"
        type="text"
        placeholder={placeholder}
        value={value}
        autoComplete="off"
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeOptionId}
        onFocus={openList}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={() => setIsOpen(false)}
      />

      {isOpen && (
        <div className={listClass} id={listId} role="listbox">
          <p className="suggest__head">
            {value.trim() === '' ? 'Popular right now' : 'Treks, packages and hotels'}
          </p>

          {results.length === 0 && (
            <p className="suggest__empty">No matches. Try Everest, Pokhara or Chitwan.</p>
          )}

          {results.map((item, index) => (
            <div
              key={item.id}
              id={listId + '-' + index}
              role="option"
              aria-selected={index === activeIndex}
              className={index === activeIndex ? 'suggest__item is-active' : 'suggest__item'}
              onMouseEnter={() => setActiveIndex(index)}
              // mousedown runs before the input loses focus, so the click is not lost
              onMouseDown={(event) => {
                event.preventDefault()
                choose(item)
              }}
            >
              <img src={item.image} alt="" />
              <span className="suggest__text">
                <strong><HighlightedName name={item.name} query={value} /></strong>
                <small>{item.meta}</small>
              </span>
              <span className={'suggest__kind suggest__kind--' + item.kind.toLowerCase()}>{item.kind}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
