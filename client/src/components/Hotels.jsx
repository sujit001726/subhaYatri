// Partner hotels and lodges across Nepal, with a simple town filter.
// At most five hotels show: the first as a wide featured card, the rest as compact row cards.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { hotels } from '../data.js'

const ALL_TOWNS = 'All'
const MAX_HOTELS = 5

// Save the cursor position so a soft light can follow it across the card
function moveSpotlight(event) {
  const box = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--spot-x', event.clientX - box.left + 'px')
  event.currentTarget.style.setProperty('--spot-y', event.clientY - box.top + 'px')
}

// Build the filter list from the data so a new town appears automatically
function getTowns() {
  const towns = [ALL_TOWNS]
  for (const hotel of hotels) {
    if (!towns.includes(hotel.town)) {
      towns.push(hotel.town)
    }
  }
  return towns
}

function HotelCard({ hotel, isFeatured }) {
  let className = 'hrow'
  if (isFeatured) {
    className = 'hrow hrow--featured'
  }

  return (
    <Link to={'/hotels?q=' + encodeURIComponent(hotel.name)} className={className} onMouseMove={moveSpotlight}>
      <div className="hrow__media">
        <img src={hotel.image} alt={hotel.name} loading="lazy" />
        <span className="hrow__verified" title="Verified property">✓</span>
      </div>

      <div className="hrow__body">
        <div className="hrow__top">
          <p className="hrow__meta">{hotel.type} · {hotel.town}</p>
          <p className="hrow__rating">★ {hotel.rating} <small>({hotel.reviews})</small></p>
        </div>
        <h3 className="hrow__name">{hotel.name}</h3>
        <p className="hrow__features">{hotel.features.join(' · ')} · {hotel.altitude}</p>

        <div className="hrow__foot">
          <p className="hrow__price">Rs {hotel.price} <small>/ night</small></p>
          <span className="hrow__link"><span>View Rooms</span> <i aria-hidden="true">→</i></span>
        </div>
      </div>
      <span className="hrow__line" aria-hidden="true" />
    </Link>
  )
}

export default function Hotels() {
  const [selectedTown, setSelectedTown] = useState(ALL_TOWNS)
  const towns = getTowns()

  const visibleHotels = []
  for (const hotel of hotels) {
    const isMatch = selectedTown === ALL_TOWNS || hotel.town === selectedTown
    if (isMatch && visibleHotels.length < MAX_HOTELS) {
      visibleHotels.push(hotel)
    }
  }

  return (
    <section className="hotels" id="hotels">
      <div className="container">
        <header className="hotels__head">
          <div>
            <p className="eyebrow">Hotels and Lodges</p>
            <h2 className="h2">Verified Stays Across Nepal</h2>
          </div>
          <p className="muted">
            City hotels, lakeside resorts, jungle lodges and mountain teahouses. Ratings come
            only from guests with a completed stay.
          </p>
        </header>

        <div className="filters" role="group" aria-label="Filter hotels by town">
          {towns.map((town) => (
            <button
              key={town}
              type="button"
              className={town === selectedTown ? 'filter is-active' : 'filter'}
              aria-pressed={town === selectedTown}
              onClick={() => setSelectedTown(town)}
            >
              {town}
            </button>
          ))}
        </div>

        {/* The key remounts the grid so the fade plays on every filter change */}
        <div className="hotel-list" key={selectedTown}>
          {visibleHotels.map((hotel, index) => (
            <HotelCard key={hotel.name} hotel={hotel} isFeatured={index === 0} />
          ))}
        </div>
      </div>
    </section>
  )
}
