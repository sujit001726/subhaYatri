// Hotel detail (/hotels/:id): photo with key facts, quick facts, room types with nightly NPR prices,
// a stay form (check-in, check-out, guests), verified-booking reviews and a short FAQ.

import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Footer from '../components/Footer.jsx'
import Crumbs from '../components/page/Crumbs.jsx'
import Faq from '../components/page/Faq.jsx'
import DateInput from '../components/page/DateInput.jsx'
import { Stepper, ICONS } from '../components/page/Fields.jsx'
import { LoadingBlock, ErrorBlock, EmptyBlock } from '../components/page/States.jsx'
import { useFetch } from '../components/page/useFetch.js'
import { useReveal } from '../components/page/useReveal.js'
import { useBooking, BookingConfirmation } from '../components/page/useBooking.jsx'
import { toIsoDate, addDays, formatDate, formatMetres, nightsBetween } from '../components/page/format.js'
import { formatRupees } from '../lib/api.js'
import { useSeo, faqSchema, breadcrumbSchema } from '../lib/seo.js'
import NotFoundPage from './NotFoundPage.jsx'
import './pages.css'

const ADVANCE_SHARE = 0.3
const MAX_STARS = 5

function Stars({ rating }) {
  const filled = []
  const empty = []
  for (let index = 0; index < MAX_STARS; index++) {
    if (index < Math.round(rating)) {
      filled.push('★')
    } else {
      empty.push('★')
    }
  }
  return (
    <p className="review__stars" aria-label={'Rated ' + rating + ' out of 5'}>
      {filled.join('')}<span>{empty.join('')}</span>
    </p>
  )
}

function buildFaq(hotel, rooms) {
  let cheapest = null
  let largest = 0
  for (const room of rooms) {
    if (!cheapest || room.pricePaisa < cheapest.pricePaisa) {
      cheapest = room
    }
    if (room.capacity > largest) {
      largest = room.capacity
    }
  }
  const items = [
    { question: 'Where is ' + hotel.name + '?', answer: hotel.name + ' is a ' + hotel.type.toLowerCase() + ' in ' + hotel.town + ', ' + hotel.district + ' district, Nepal' + (hotel.altitude ? ', at ' + formatMetres(hotel.altitude) + ' above sea level' : '') + '.' },
    { question: 'How much does a night at ' + hotel.name + ' cost?', answer: cheapest ? 'Rooms start at ' + formatRupees(cheapest.pricePaisa) + ' per night for the ' + cheapest.name + '. ' + rooms.length + ' room types are available.' : 'Room prices are listed on this page.' },
    { question: 'What facilities does ' + hotel.name + ' offer?', answer: (hotel.features || []).length > 0 ? 'Facilities include ' + hotel.features.join(', ') + '.' : 'Facilities are listed by the hotel on this page.' },
    { question: 'Are the reviews for ' + hotel.name + ' genuine?', answer: 'Yes. Only guests with a completed SubhaYatri booking can leave a review, and each one is labelled Verified Booking.' },
  ]
  if (largest > 0) {
    items.splice(2, 0, { question: 'How many guests can stay in one room?', answer: 'The largest room type sleeps ' + largest + ' guests.' })
  }
  return items
}

export default function HotelDetailPage() {
  const { id } = useParams()
  const pageRef = useRef(null)
  const { data, isLoading, error, errorStatus, reload } = useFetch('/hotels/' + id)
  const bookingFlow = useBooking()
  const [roomId, setRoomId] = useState(null)
  const [checkIn, setCheckIn] = useState(null)
  const [checkOut, setCheckOut] = useState(null)
  const [guests, setGuests] = useState(2)
  const [dateError, setDateError] = useState('')

  let hotel = null
  let rooms = []
  let reviews = []
  if (data) {
    hotel = data.hotel
    rooms = data.rooms || []
    reviews = data.reviews || []
  }

  useEffect(() => {
    if (rooms.length > 0 && roomId === null) {
      setRoomId(rooms[0].id)
    }
  }, [rooms.length])

  useReveal(pageRef, [Boolean(hotel), bookingFlow.booking ? 1 : 0])

  let faqItems = []
  let jsonLd = []
  let seoTitle = 'Hotel'
  let seoDescription = 'Verified hotel in Nepal with nightly prices in NPR.'
  if (hotel) {
    faqItems = buildFaq(hotel, rooms)
    seoTitle = hotel.name + ', ' + hotel.town + ': Rooms and Prices'
    seoDescription = hotel.type + ' in ' + hotel.town + ', Nepal. Rooms from ' + formatRupees(hotel.pricePaisa) + ' per night, ' + (hotel.features || []).join(', ') + '. Verified-booking reviews.'
    const roomOffers = []
    for (const room of rooms) {
      roomOffers.push({
        '@type': 'Offer',
        name: room.name,
        price: Math.round(room.pricePaisa / 100),
        priceCurrency: 'NPR',
        unitText: 'per night',
        itemOffered: { '@type': 'HotelRoom', name: room.name, occupancy: { '@type': 'QuantitativeValue', maxValue: room.capacity } },
      })
    }
    const hotelSchema = {
      '@context': 'https://schema.org',
      '@type': 'Hotel',
      name: hotel.name,
      image: 'https://subhayatri.com' + (hotel.image || '/images/hotel-2.jpg'),
      address: { '@type': 'PostalAddress', addressLocality: hotel.town, addressRegion: hotel.district, addressCountry: 'NP' },
      amenityFeature: (hotel.features || []).map((feature) => ({ '@type': 'LocationFeatureSpecification', name: feature, value: true })),
      priceRange: 'From ' + formatRupees(hotel.pricePaisa) + ' per night',
      currenciesAccepted: 'NPR',
      makesOffer: roomOffers,
    }
    if (hotel.rating && hotel.reviewCount > 0) {
      hotelSchema.aggregateRating = { '@type': 'AggregateRating', ratingValue: hotel.rating, reviewCount: hotel.reviewCount, bestRating: 5 }
    }
    jsonLd = [
      hotelSchema,
      breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Hotels', path: '/hotels' }, { name: hotel.name, path: '/hotels/' + hotel.id }]),
      faqSchema(faqItems),
    ]
  }
  useSeo({ title: seoTitle, description: seoDescription, path: '/hotels/' + id, image: hotel && hotel.image ? hotel.image : undefined, jsonLd })

  if (errorStatus === 404 || errorStatus === 400) {
    return <NotFoundPage />
  }
  if (!hotel) {
    return (
      <>
        <main className="page page--loading container" ref={pageRef}>
          {isLoading && <LoadingBlock label="Loading the hotel" rows={4} />}
          {error && <ErrorBlock message={error} onRetry={reload} />}
        </main>
        <Footer />
      </>
    )
  }

  let selectedRoom = null
  for (const room of rooms) {
    if (room.id === roomId) {
      selectedRoom = room
    }
  }
  const nights = nightsBetween(checkIn, checkOut)
  let estimatedTotal = 0
  if (selectedRoom && nights > 0) {
    estimatedTotal = selectedRoom.pricePaisa * nights
  }
  const maxGuests = selectedRoom ? selectedRoom.capacity : 4

  function changeCheckIn(date) {
    setCheckIn(date)
    if (date && (!checkOut || checkOut <= date)) {
      setCheckOut(addDays(date, 1))
    }
  }

  function changeRoom(room) {
    setRoomId(room.id)
    if (guests > room.capacity) {
      setGuests(room.capacity)
    }
  }

  function submitBooking(event) {
    event.preventDefault()
    if (!checkIn || !checkOut || nights < 1) {
      setDateError('Choose check-in and check-out dates.')
      return
    }
    setDateError('')
    bookingFlow.createBooking({
      type: 'hotel',
      hotelId: hotel.id,
      roomId,
      startDate: toIsoDate(checkIn),
      endDate: toIsoDate(checkOut),
      travellers: guests,
    })
  }

  function scrollToRooms(event) {
    event.preventDefault()
    const target = document.getElementById('rooms')
    window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 40, behavior: 'smooth' })
  }

  let ratingText = 'New listing'
  if (hotel.rating) {
    ratingText = Number(hotel.rating).toFixed(1) + ' / 5 (' + hotel.reviewCount + ')'
  }

  return (
    <>
      <main className="page" ref={pageRef}>
        <header className="page-head container">
          <Crumbs items={[{ name: 'Home', path: '/' }, { name: 'Hotels', path: '/hotels' }, { name: hotel.name, path: '/hotels/' + hotel.id }]} />
          <div className="page-head__grid">
            <div>
              <p className="eyebrow eyebrow--dark reveal">{hotel.type} · {hotel.town}</p>
              <h1 className="page-title reveal">{hotel.name}</h1>
            </div>
            <div className="dhead__side reveal">
              <p className="dhead__price"><small>From</small> {formatRupees(hotel.pricePaisa)} <small>per night</small></p>
              <div className="dhead__actions">
                <a href="#rooms" className="btn btn--accent" onClick={scrollToRooms}>Choose a Room</a>
                <Link to="/hotels" className="btn btn--outline">All Hotels</Link>
              </div>
            </div>
          </div>
        </header>

        <div className="container">
          <figure className="cine reveal">
            <img src={hotel.image || '/images/hotel-2.jpg'} alt={hotel.name + ', ' + hotel.type.toLowerCase() + ' in ' + hotel.town} fetchpriority="high" />
            <dl className="cine__bar glass">
              <div><dt>Town</dt><dd>{hotel.town}</dd></div>
              <div><dt>Altitude</dt><dd>{formatMetres(hotel.altitude)}</dd></div>
              <div><dt>Room Types</dt><dd>{rooms.length}</dd></div>
              <div><dt>Guest Rating</dt><dd>{hotel.rating ? Number(hotel.rating).toFixed(1) + ' / 5' : 'New'}</dd></div>
            </dl>
          </figure>
        </div>

        <section className="pg-section" aria-labelledby="overview-title">
          <div className="container overview">
            <div className="reveal">
              <p className="eyebrow eyebrow--dark">The Property</p>
              <h2 className="pg-h2" id="overview-title">About {hotel.name}</h2>
              <p className="overview__text">{hotel.description || hotel.name + ' is a verified ' + hotel.type.toLowerCase() + ' in ' + hotel.town + ', ' + hotel.district + ' district, operated by ' + (hotel.companyName || 'an approved partner') + '.'}</p>
              <ul className="tags">
                {(hotel.features || []).map((feature) => <li key={feature}>{feature}</li>)}
              </ul>
            </div>
            <aside className="qf reveal" aria-labelledby="quick-facts-title">
              <h2 className="qf__title" id="quick-facts-title">Quick Facts</h2>
              <dl>
                <div><dt>Property</dt><dd>{hotel.name}</dd></div>
                <div><dt>Type</dt><dd>{hotel.type}</dd></div>
                <div><dt>Location</dt><dd>{hotel.town}, {hotel.district} district, Nepal</dd></div>
                {hotel.altitude ? <div><dt>Altitude</dt><dd>{formatMetres(hotel.altitude)}</dd></div> : null}
                <div><dt>Price</dt><dd>From {formatRupees(hotel.pricePaisa)} per night</dd></div>
                <div><dt>Guest rating</dt><dd>{ratingText}</dd></div>
                <div><dt>Payment</dt><dd>30% advance through Khalti, held until check-out</dd></div>
              </dl>
            </aside>
          </div>
        </section>

        <section className="pg-section pg-section--white" id="rooms" aria-labelledby="rooms-title">
          <div className="container">
            <div className="sec-head reveal">
              <div>
                <p className="eyebrow eyebrow--dark">Rooms</p>
                <h2 className="pg-h2" id="rooms-title">Choose Your Room and Dates</h2>
              </div>
              <p className="muted-dark">Prices are per room per night in Nepali rupees. The hotel confirms availability after your request.</p>
            </div>

            {rooms.length === 0 ? (
              <EmptyBlock title="No Rooms Listed Yet" text="This hotel has not published its room types. Please check again soon." />
            ) : (
              <div className="rooms" role="radiogroup" aria-label="Room types">
                {rooms.map((room) => {
                  const isSelected = room.id === roomId
                  return (
                    <button key={room.id} type="button" role="radio" aria-checked={isSelected} className={isSelected ? 'room is-selected reveal' : 'room reveal'} onClick={() => changeRoom(room)}>
                      <span>
                        <span className="room__name">{room.name}</span>
                        <span className="room__meta">Sleeps {room.capacity}{(room.features || []).length > 0 ? ' · ' + room.features.join(' · ') : ''}</span>
                      </span>
                      <span className="room__price">{formatRupees(room.pricePaisa)} <small>/ night</small></span>
                      <span className="offer__check" aria-hidden="true" />
                    </button>
                  )
                })}
              </div>
            )}

            {rooms.length > 0 && (
              <div className="book book--spaced reveal">
                {bookingFlow.booking ? (
                  <BookingConfirmation booking={bookingFlow.booking} isPaying={bookingFlow.isPaying} onPay={bookingFlow.payAdvance} error={bookingFlow.error} />
                ) : (
                  <form className="book__form" onSubmit={submitBooking} noValidate>
                    <div className="book__main">
                    <div className="book__fields book__fields--3">
                      <DateInput label="Check-in" icon={ICONS.calendar} value={checkIn} onChange={changeCheckIn} hint="Check-in from 14:00" error={dateError || bookingFlow.fieldErrors.startDate} />
                      <DateInput label="Check-out" icon={ICONS.calendar} value={checkOut} onChange={setCheckOut} minDate={checkIn ? addDays(checkIn, 1) : addDays(new Date(), 1)} hint="Check-out by 11:00" error={bookingFlow.fieldErrors.endDate} />
                      <Stepper label="Guests" icon={ICONS.people} value={guests} onChange={setGuests} min={1} max={maxGuests} />
                    </div>
                    </div>
                    <div className="book__summary">
                      <dl>
                        <div><dt>Room</dt><dd>{selectedRoom ? selectedRoom.name : '—'}</dd></div>
                        <div><dt>Stay</dt><dd>{nights > 0 ? formatDate(checkIn) + ' – ' + formatDate(checkOut) : 'Choose dates'}</dd></div>
                        <div><dt>Nightly rate</dt><dd>{selectedRoom ? formatRupees(selectedRoom.pricePaisa) + ' × ' + nights : '—'}</dd></div>
                        <div className="book__total"><dt>Estimated total</dt><dd>{formatRupees(estimatedTotal)}</dd></div>
                        <div><dt>Advance now (30%)</dt><dd>{formatRupees(Math.round(estimatedTotal * ADVANCE_SHARE))}</dd></div>
                      </dl>
                      <button type="submit" className="btn btn--accent book__submit" disabled={bookingFlow.isSaving}>
                        {bookingFlow.isSaving ? 'Sending Request…' : 'Request Booking'}
                      </button>
                      {bookingFlow.error && <p className="form-error" role="alert">{bookingFlow.error}</p>}
                      <p className="book__note">{bookingFlow.user ? 'The server confirms the final total.' : 'You will be asked to sign in before the request is sent.'}</p>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </section>

        <section className="pg-section" aria-labelledby="reviews-title">
          <div className="container">
            <div className="sec-head reveal">
              <div>
                <p className="eyebrow eyebrow--dark">Guest Reviews</p>
                <h2 className="pg-h2" id="reviews-title">From Completed Stays</h2>
              </div>
              <p className="muted-dark">Only guests whose booking was completed can review, so every review below is from a verified stay.</p>
            </div>
            {reviews.length === 0 ? (
              <EmptyBlock title="No Reviews Yet" text="Reviews appear here after guests complete a stay booked through SubhaYatri." />
            ) : (
              <ul className="review-grid">
                {reviews.map((review) => (
                  <li key={review.id} className="reveal">
                    <figure className="review">
                      <div className="review__top">
                        <Stars rating={review.rating} />
                        <span className="verified">Verified Booking</span>
                      </div>
                      <blockquote>{review.comment}</blockquote>
                      <figcaption>
                        {review.authorName}
                        <span>{review.authorCountry ? review.authorCountry + ' · ' : ''}Stayed {formatDate(review.stayDate || review.createdAt)}</span>
                      </figcaption>
                    </figure>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <Faq items={faqItems} title={'Staying at ' + hotel.name} />
      </main>
      <Footer />
    </>
  )
}
