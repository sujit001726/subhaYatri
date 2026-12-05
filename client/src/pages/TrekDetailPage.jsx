// Trek detail (/treks/:slug): wide photo with key facts, quick facts, altitude profile,
// day-by-day itinerary with photos, weather advisor, permits, partner offers, booking and FAQ.
// Booking: POST /bookings, then Pay Advance through Khalti. Signed-in visits are logged for recommendations.

import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import Footer from '../components/Footer.jsx'
import Crumbs from '../components/page/Crumbs.jsx'
import Faq from '../components/page/Faq.jsx'
import TrekCard from '../components/page/TrekCard.jsx'
import TrustScore from '../components/page/TrustScore.jsx'
import AltitudeChart from '../components/page/AltitudeChart.jsx'
import WeatherAdvisor from '../components/page/WeatherAdvisor.jsx'
import DateInput from '../components/page/DateInput.jsx'
import { Stepper, ICONS } from '../components/page/Fields.jsx'
import { LoadingBlock, ErrorBlock } from '../components/page/States.jsx'
import { useFetch } from '../components/page/useFetch.js'
import { useReveal } from '../components/page/useReveal.js'
import { useBooking, BookingConfirmation } from '../components/page/useBooking.jsx'
import { formatNpr, formatMetres, toIsoDate, addDays, formatDate } from '../components/page/format.js'
import { api, formatRupees } from '../lib/api.js'
import { useSeo, faqSchema, breadcrumbSchema } from '../lib/seo.js'
import NotFoundPage from './NotFoundPage.jsx'
import './pages.css'

const ADVANCE_SHARE = 0.3
const DAYS_PER_PHOTO_ROW = 4
const BEST_SEASONS = 'March to May and October to November'

// Photos shown between itinerary days, chosen to match each region
const ROUTE_PHOTOS = {
  ebc: ['hero', 'ebc', 'guide', 'gokyo'],
  gokyo: ['gokyo', 'hero', 'guide', 'ebc'],
  annapurna: ['annapurna', 'muktinath', 'guide', 'pokhara'],
  langtang: ['langtang', 'guide', 'kathmandu', 'hero'],
  manaslu: ['manaslu', 'guide', 'annapurna', 'hero'],
  mustang: ['mustang', 'muktinath', 'guide', 'annapurna'],
}
const PHOTO_ALTS = {
  hero: 'Ama Dablam peak rising above the Khumbu valley',
  ebc: 'Snow-capped Himalayan summit on the Everest route',
  gokyo: 'Glacial lake beneath snow-covered peaks at Gokyo',
  guide: 'Trekker with a backpack crossing a snow-covered ridge',
  annapurna: 'Annapurna peaks above the trail',
  muktinath: 'Temple at Muktinath in the Mustang district',
  pokhara: 'Boats on Phewa Lake in Pokhara',
  langtang: 'Snowy mountain range in Langtang',
  kathmandu: 'Kathmandu valley, the starting point of the trek',
  manaslu: 'Hiker looking at the Manaslu range',
  mustang: 'Dry rocky landscape of Upper Mustang with mountains behind',
}

// One factual sentence per day when the route database has no description
function describeDay(day, previousAltitude, isFirst) {
  const altitude = Number(day.sleepAltitude)
  const gain = altitude - previousAltitude
  if (isFirst) {
    return 'Overnight at ' + formatMetres(altitude) + '.'
  }
  if (gain === 0 && altitude < 2500) {
    return 'Day in ' + day.place.replace(/ \(.*\)$/, '') + ' at ' + formatMetres(altitude) + '.'
  }
  if (gain === 0) {
    return 'Acclimatisation day: a short hike to a higher viewpoint, then back to sleep at the same altitude of ' + formatMetres(altitude) + '.'
  }
  if (gain > 0) {
    return 'Climb of ' + formatMetres(gain) + ' to sleep at ' + formatMetres(altitude) + '.'
  }
  return 'Descent of ' + formatMetres(Math.abs(gain)) + ' to sleep at ' + formatMetres(altitude) + '.'
}

function buildFaq(trek, days, permits) {
  let highestDay = null
  let restDays = 0
  for (let index = 0; index < days.length; index++) {
    if (!highestDay || Number(days[index].sleepAltitude) > Number(highestDay.sleepAltitude)) {
      highestDay = days[index]
    }
    if (index > 0 && days[index].sleepAltitude === days[index - 1].sleepAltitude) {
      restDays = restDays + 1
    }
  }

  const permitNames = []
  for (const permit of permits) {
    permitNames.push(permit.name)
  }

  let guideAnswer = 'A guide is optional on this route, but a licensed guide is recommended above 3,000 m.'
  if (trek.requiresGuide) {
    guideAnswer = 'Yes. Foreign trekkers must walk with a government-licensed guide on the ' + trek.name + ' route. Every guide offered on SubhaYatri has a licence checked by an administrator.'
  }

  let altitudeAnswer = 'The highest point is ' + formatMetres(trek.maxAltitude) + '.'
  if (highestDay) {
    altitudeAnswer = 'The highest point is ' + formatMetres(trek.maxAltitude) + '. The highest overnight stop is ' + highestDay.place + ' at ' + formatMetres(highestDay.sleepAltitude) + '. The itinerary includes ' + restDays + ' acclimatisation day' + (restDays === 1 ? '' : 's') + '.'
  }

  let permitAnswer = 'Permit details for this route are being updated.'
  if (permitNames.length > 0) {
    permitAnswer = 'You need: ' + permitNames.join(', ') + '. Fees differ for foreign, SAARC and Nepali trekkers and are listed in the permits table on this page.'
  }

  return [
    { question: 'Do I need a licensed guide for the ' + trek.name + '?', answer: guideAnswer },
    { question: 'Which permits are required for the ' + trek.name + '?', answer: permitAnswer },
    { question: 'What is the maximum altitude on the ' + trek.name + '?', answer: altitudeAnswer },
    { question: 'When is the best season for the ' + trek.name + '?', answer: 'The best seasons are ' + BEST_SEASONS + ', when skies are clearest. Winter brings snow on high passes and the June to September monsoon brings rain and leeches at lower altitudes.' },
    { question: 'How much does the ' + trek.name + ' cost?', answer: 'Verified partners offer this ' + trek.days + '-day trek from ' + formatRupees(trek.pricePaisa) + ' per person. Permits are extra and a 30% advance secures the booking.' },
  ]
}

function permitFee(rupees, perDay) {
  if (rupees) {
    return formatNpr(rupees)
  }
  if (perDay) {
    return formatNpr(perDay) + ' / day'
  }
  return '—'
}

function TrekDetail({ slug }) {
  const location = useLocation()
  const pageRef = useRef(null)
  const { data, isLoading, error, errorStatus, reload } = useFetch('/treks/' + slug)
  const recommendations = useFetch('/recommendations')
  const bookingFlow = useBooking()

  const [selectedCompanyId, setSelectedCompanyId] = useState(null)
  const [startDate, setStartDate] = useState(null)
  const [travellers, setTravellers] = useState(2)
  const [notes, setNotes] = useState('')
  const [dateError, setDateError] = useState('')

  let trek = null
  let days = []
  let permits = []
  let offers = []
  if (data) {
    trek = data.trek
    days = data.days || []
    permits = data.permits || []
    offers = data.offers || []
  }

  // Pick the first offer once offers arrive (and again when moving to another trek)
  useEffect(() => {
    let isListed = false
    for (const offer of offers) {
      if (offer.companyId === selectedCompanyId) {
        isListed = true
      }
    }
    if (offers.length > 0 && !isListed) {
      setSelectedCompanyId(offers[0].companyId)
    }
  }, [trek ? trek.id : null, offers.length])

  // Log the visit for personalised recommendations (signed-in users only; failures are ignored)
  useEffect(() => {
    if (trek && bookingFlow.user) {
      api('/interactions', { method: 'POST', body: { trekId: trek.id, kind: 'view' } }).catch(() => {})
    }
  }, [trek ? trek.id : null, bookingFlow.user ? bookingFlow.user.id : null])

  // Coming back from sign-in with #book: jump to the booking form
  useEffect(() => {
    if (trek && location.hash === '#book') {
      const target = document.getElementById('book')
      if (target) {
        setTimeout(() => window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 90 }), 120)
      }
    }
  }, [trek ? trek.id : null, location.hash])

  useReveal(pageRef, [Boolean(trek), recommendations.data ? 1 : 0, bookingFlow.booking ? 1 : 0])

  let faqItems = []
  let jsonLd = []
  if (trek) {
    faqItems = buildFaq(trek, days, permits)
    const itineraryItems = []
    for (const day of days) {
      itineraryItems.push({ '@type': 'ListItem', position: day.dayNo, name: 'Day ' + day.dayNo + ': ' + day.place + ' (' + day.sleepAltitude + ' m)' })
    }
    jsonLd = [
      {
        '@context': 'https://schema.org',
        '@type': 'TouristTrip',
        name: trek.name,
        description: trek.description || trek.name + ' is a ' + trek.days + '-day trek in the ' + trek.region + ' region of Nepal reaching ' + trek.maxAltitude + ' m.',
        image: 'https://subhayatri.com' + (trek.image || '/images/hero.jpg'),
        touristType: 'Trekkers',
        itinerary: { '@type': 'ItemList', numberOfItems: days.length, itemListElement: itineraryItems },
        offers: {
          '@type': 'Offer',
          price: Math.round(trek.pricePaisa / 100),
          priceCurrency: 'NPR',
          availability: 'https://schema.org/InStock',
          url: 'https://subhayatri.com/treks/' + trek.slug,
        },
        provider: { '@type': 'TravelAgency', name: 'SubhaYatri', url: 'https://subhayatri.com' },
      },
      breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Treks', path: '/treks' }, { name: trek.name, path: '/treks/' + trek.slug }]),
      faqSchema(faqItems),
    ]
  }

  let seoTitle = 'Trek Details'
  let seoDescription = 'Itinerary, permits, altitude profile and verified partner prices for a Nepal trek.'
  if (trek) {
    seoTitle = trek.name + ' Trek: ' + trek.days + '-Day Itinerary, Permits and Cost'
    seoDescription = trek.name + ' in the ' + trek.region + ' region: ' + trek.days + ' days, maximum altitude ' + formatMetres(trek.maxAltitude) + ', ' + trek.level.toLowerCase() + ' level. Day-by-day plan, permit fees in NPR and offers from ' + formatRupees(trek.pricePaisa) + '.'
  }
  useSeo({ title: seoTitle, description: seoDescription, path: '/treks/' + slug, image: trek && trek.image ? trek.image : undefined, jsonLd })

  if (errorStatus === 404) {
    return <NotFoundPage />
  }

  if (!trek) {
    return (
      <>
        <main className="page page--loading container" ref={pageRef}>
          {isLoading && <LoadingBlock label="Loading the trek" rows={4} />}
          {error && <ErrorBlock message={error} onRetry={reload} />}
        </main>
        <Footer />
      </>
    )
  }

  let selectedOffer = null
  for (const offer of offers) {
    if (offer.companyId === selectedCompanyId) {
      selectedOffer = offer
    }
  }

  let pricePerPerson = trek.pricePaisa
  if (selectedOffer) {
    pricePerPerson = selectedOffer.pricePaisa
  }
  const estimatedTotal = pricePerPerson * travellers
  let endDate = null
  if (startDate) {
    endDate = addDays(startDate, trek.days - 1)
  }

  function scrollToBooking(event) {
    event.preventDefault()
    const target = document.getElementById('book')
    window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 40, behavior: 'smooth' })
  }

  function submitBooking(event) {
    event.preventDefault()
    if (!startDate) {
      setDateError('Choose a start date.')
      return
    }
    setDateError('')
    bookingFlow.createBooking({
      type: 'trek',
      trekId: trek.id,
      companyId: selectedCompanyId,
      startDate: toIsoDate(startDate),
      endDate: toIsoDate(endDate),
      travellers,
      notes: notes.trim(),
    })
  }

  // Foreign-national permit total (fixed fees only; per-day restricted fees are listed separately)
  let foreignPermitTotal = 0
  let hasPerDayPermit = false
  for (const permit of permits) {
    foreignPermitTotal = foreignPermitTotal + Number(permit.feeForeignerNpr || 0)
    if (permit.feeNprPerDay) {
      hasPerDayPermit = true
    }
  }

  const photos = ROUTE_PHOTOS[trek.slug] || ['hero', 'guide', 'ebc', 'annapurna']
  let leadText = trek.description
  if (!leadText) {
    leadText = trek.name + ' is a ' + trek.days + '-day ' + trek.level.toLowerCase() + ' trek in the ' + trek.region + ' region of Nepal, reaching ' + formatMetres(trek.maxAltitude) + '. Every day below lists the overnight stop and its sleeping altitude.'
  }

  // Itinerary rows, with a pair of photos after every few days
  const itineraryRows = []
  let previousAltitude = 0
  let photoIndex = 1
  for (let index = 0; index < days.length; index++) {
    const day = days[index]
    let text = day.description
    if (!text) {
      text = describeDay(day, previousAltitude, index === 0)
    }
    const gain = Number(day.sleepAltitude) - previousAltitude
    const isSteep = index > 0 && Number(day.sleepAltitude) > 3000 && gain > 500
    previousAltitude = Number(day.sleepAltitude)

    itineraryRows.push(
      <li key={'day-' + day.dayNo} className="itin__day reveal">
        <span className="itin__num">Day {String(day.dayNo).padStart(2, '0')}</span>
        <div className="itin__text">
          <h3>{day.place}</h3>
          <p>{text}</p>
          {isSteep && <p className="itin__warn">Gain above the 500 m guideline. Watch for symptoms of altitude sickness.</p>}
        </div>
        <span className="itin__alt">{formatMetres(day.sleepAltitude)}</span>
      </li>
    )

    const isPhotoBreak = (index + 1) % DAYS_PER_PHOTO_ROW === 0 && index < days.length - 2
    if (isPhotoBreak) {
      const first = photos[photoIndex % photos.length]
      const second = photos[(photoIndex + 1) % photos.length]
      photoIndex = photoIndex + 2
      itineraryRows.push(
        <li key={'photos-' + day.dayNo} className="itin__photos reveal">
          <figure>
            <img src={'/images/' + first + '.jpg'} alt={PHOTO_ALTS[first]} loading="lazy" />
            <figcaption>{PHOTO_ALTS[first]}</figcaption>
          </figure>
          <figure>
            <img src={'/images/' + second + '.jpg'} alt={PHOTO_ALTS[second]} loading="lazy" />
            <figcaption>{PHOTO_ALTS[second]}</figcaption>
          </figure>
        </li>
      )
    }
  }

  let recommended = []
  if (recommendations.data && recommendations.data.treks) {
    for (const item of recommendations.data.treks) {
      if (item.slug !== trek.slug && recommended.length < 3) {
        recommended.push(item)
      }
    }
  }

  return (
    <>
      <main className="page" ref={pageRef}>
        <header className="page-head container">
          <Crumbs items={[{ name: 'Home', path: '/' }, { name: 'Treks', path: '/treks' }, { name: trek.name, path: '/treks/' + trek.slug }]} />
          <div className="page-head__grid">
            <div>
              <p className="eyebrow eyebrow--dark reveal">{trek.region} Region · {trek.level}</p>
              <h1 className="page-title reveal">{trek.name}</h1>
            </div>
            <div className="dhead__side reveal">
              <p className="dhead__price"><small>From</small> {formatRupees(trek.pricePaisa)} <small>per person</small></p>
              <div className="dhead__actions">
                <a href="#book" className="btn btn--accent" onClick={scrollToBooking}>Book This Trek</a>
                <Link to={'/plan?trek=' + trek.slug} className="btn btn--outline">Generate an Itinerary</Link>
              </div>
            </div>
          </div>
        </header>

        <div className="container">
          <figure className="cine reveal">
            <img src={trek.image || '/images/hero.jpg'} alt={trek.name + ' in the ' + trek.region + ' region of Nepal'} fetchpriority="high" />
            <dl className="cine__bar glass">
              <div><dt>Duration</dt><dd>{trek.days} days</dd></div>
              <div><dt>Max Altitude</dt><dd>{formatMetres(trek.maxAltitude)}</dd></div>
              <div><dt>Level</dt><dd>{trek.level}</dd></div>
              <div><dt>Licensed Guide</dt><dd>{trek.requiresGuide ? 'Required' : 'Optional'}</dd></div>
            </dl>
          </figure>
        </div>

        <section className="pg-section" aria-labelledby="overview-title">
          <div className="container overview">
            <div className="reveal">
              <p className="eyebrow eyebrow--dark">Overview</p>
              <h2 className="pg-h2" id="overview-title">About the {trek.name}</h2>
              <p className="overview__text">{leadText}</p>
              {trek.tags && trek.tags.length > 0 && (
                <ul className="tags">
                  {trek.tags.map((tag) => <li key={tag}>{tag}</li>)}
                </ul>
              )}
            </div>
            <aside className="qf reveal" aria-labelledby="quick-facts-title">
              <h2 className="qf__title" id="quick-facts-title">Quick Facts</h2>
              <dl>
                <div><dt>Route</dt><dd>{trek.name}, {trek.region} region, Nepal</dd></div>
                <div><dt>Duration</dt><dd>{trek.days} days, {Math.max(days.length - 1, 0)} nights on the trail</dd></div>
                <div><dt>Maximum altitude</dt><dd>{formatMetres(trek.maxAltitude)}</dd></div>
                <div><dt>Difficulty</dt><dd>{trek.level}</dd></div>
                <div><dt>Guide rule</dt><dd>{trek.requiresGuide ? 'Licensed guide required for foreign trekkers' : 'Guide optional'}</dd></div>
                <div><dt>Permits</dt><dd>{permits.length} permits, {formatNpr(foreignPermitTotal)} for foreign nationals{hasPerDayPermit ? ' plus a per-day restricted-area fee' : ''}</dd></div>
                <div><dt>Best seasons</dt><dd>{BEST_SEASONS}</dd></div>
                <div><dt>Price</dt><dd>From {formatRupees(trek.pricePaisa)} per person</dd></div>
              </dl>
            </aside>
          </div>
        </section>

        <section className="pg-section pg-section--white" aria-labelledby="altitude-title">
          <div className="container">
            <div className="sec-head reveal">
              <div>
                <p className="eyebrow eyebrow--dark">Altitude Profile</p>
                <h2 className="pg-h2" id="altitude-title">Sleeping Altitude by Day</h2>
              </div>
              <p className="muted-dark">Above 3,000 m, sleeping altitude should rise by no more than 500 m a night. Red bars mark the days that exceed it.</p>
            </div>
            {days.length > 0 ? <AltitudeChart days={days} /> : <p className="muted-dark">The altitude profile for this route is being prepared.</p>}
          </div>
        </section>

        <section className="pg-section" aria-labelledby="itinerary-title">
          <div className="container">
            <div className="sec-head reveal">
              <div>
                <p className="eyebrow eyebrow--dark">Itinerary</p>
                <h2 className="pg-h2" id="itinerary-title">Day-by-Day Itinerary</h2>
              </div>
              <p className="muted-dark">Overnight stops and sleeping altitudes from the SubhaYatri route database. Your partner may adjust the plan for weather and group pace.</p>
            </div>
            <ol className="itin">{itineraryRows}</ol>
          </div>
        </section>

        <section className="pg-section pg-section--dark" aria-labelledby="weather-title">
          <div className="container">
            <div className="sec-head reveal">
              <div>
                <p className="eyebrow">Weather Advisor</p>
                <h2 className="pg-h2" id="weather-title">Forecast on the Route</h2>
              </div>
              <p className="muted">Daily forecast at key overnight stops with a risk rating for snow, wind and rain.</p>
            </div>
            <WeatherAdvisor slug={trek.slug} />
          </div>
        </section>

        <section className="pg-section" aria-labelledby="permits-title">
          <div className="container">
            <div className="sec-head reveal">
              <div>
                <p className="eyebrow eyebrow--dark">Permits and Fees</p>
                <h2 className="pg-h2" id="permits-title">Permits by Nationality</h2>
              </div>
              <p className="muted-dark">Government fees in Nepali rupees per person. Nepali citizens pay local rates; confirm current fees with your partner before departure.</p>
            </div>
            {permits.length === 0 ? (
              <p className="muted-dark">Permit details for this route are being updated.</p>
            ) : (
              <table className="permits reveal">
                <thead>
                  <tr><th scope="col">Permit</th><th scope="col">Foreign Nationals</th><th scope="col">SAARC Nationals</th><th scope="col">Notes</th></tr>
                </thead>
                <tbody>
                  {permits.map((permit) => (
                    <tr key={permit.name}>
                      <th scope="row">{permit.name}</th>
                      <td data-label="Foreign">{permitFee(permit.feeForeignerNpr, permit.feeNprPerDay)}</td>
                      <td data-label="SAARC">{permitFee(permit.feeSaarcNpr, permit.feeNprPerDay)}</td>
                      <td data-label="Notes" className="permits__notes">{permit.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <section className="pg-section pg-section--white" id="book" aria-labelledby="book-title">
          <div className="container">
            <div className="sec-head reveal">
              <div>
                <p className="eyebrow eyebrow--dark">Verified Partners</p>
                <h2 className="pg-h2" id="book-title">Choose a Partner and Book</h2>
              </div>
              <p className="muted-dark">Each partner sets its own price. The Trust Score combines verified reviews, completed trips and cancellations.</p>
            </div>

            {offers.length === 0 ? (
              <p className="muted-dark">No partner offers this trek yet. Generate an itinerary now and check back soon.</p>
            ) : (
              <div className="offers" role="radiogroup" aria-label="Partner offers">
                {offers.map((offer) => {
                  const isSelected = offer.companyId === selectedCompanyId
                  return (
                    <button key={offer.companyId} type="button" role="radio" aria-checked={isSelected}
                      className={isSelected ? 'offer is-selected reveal' : 'offer reveal'} onClick={() => setSelectedCompanyId(offer.companyId)}>
                      <span className="offer__top">
                        <span className="offer__name">{offer.companyName}</span>
                        <span className="offer__check" aria-hidden="true" />
                      </span>
                      <TrustScore score={offer.trustScore} />
                      <span className="offer__price">{formatRupees(offer.pricePaisa)} <small>per person</small></span>
                    </button>
                  )
                })}
              </div>
            )}

            {offers.length > 0 && (
              <div className="book reveal">
                {bookingFlow.booking ? (
                  <BookingConfirmation booking={bookingFlow.booking} isPaying={bookingFlow.isPaying} onPay={bookingFlow.payAdvance} error={bookingFlow.error} />
                ) : (
                  <form className="book__form" onSubmit={submitBooking} noValidate>
                    <div className="book__main">
                    <div className="book__fields">
                      <DateInput label="Start date" icon={ICONS.calendar} value={startDate} onChange={setStartDate} minDate={addDays(new Date(), 7)} error={dateError || bookingFlow.fieldErrors.startDate} />
                      <Stepper label="Travellers" icon={ICONS.people} value={travellers} onChange={setTravellers} min={1} max={selectedOffer && selectedOffer.groupSizeMax ? selectedOffer.groupSizeMax : 12} />
                    </div>
                    <label className="book__notes">
                      <span>Notes for the partner (optional)</span>
                      <textarea rows="3" maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Dietary needs, preferred language, porter requirements" />
                    </label>

                    </div>
                    <div className="book__summary">
                      <dl>
                        <div><dt>Partner</dt><dd>{selectedOffer ? selectedOffer.companyName : '—'}</dd></div>
                        <div><dt>Dates</dt><dd>{startDate ? formatDate(startDate) + ' – ' + formatDate(endDate) : 'Choose a start date'}</dd></div>
                        <div><dt>Trek price</dt><dd>{formatRupees(pricePerPerson)} × {travellers}</dd></div>
                        <div className="book__total"><dt>Estimated total</dt><dd>{formatRupees(estimatedTotal)}</dd></div>
                        <div><dt>Advance now (30%)</dt><dd>{formatRupees(Math.round(estimatedTotal * ADVANCE_SHARE))}</dd></div>
                      </dl>
                      <button type="submit" className="btn btn--accent book__submit" disabled={bookingFlow.isSaving}>
                        {bookingFlow.isSaving ? 'Sending Request…' : 'Request Booking'}
                      </button>
                      {bookingFlow.error && <p className="form-error" role="alert">{bookingFlow.error}</p>}
                      <p className="book__note">{bookingFlow.user ? 'The server confirms the final total. Permit fees are paid separately.' : 'You will be asked to sign in before the request is sent.'}</p>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </section>

        <Faq items={faqItems} title={'About the ' + trek.name + ': Common Questions'} />

        {recommended.length > 0 && (
          <section className="pg-section pg-section--white" aria-labelledby="recs-title">
            <div className="container">
              <div className="sec-head reveal">
                <div>
                  <p className="eyebrow eyebrow--dark">Recommended</p>
                  <h2 className="pg-h2" id="recs-title">You May Also Like</h2>
                </div>
                <Link to="/treks" className="link-btn">View all treks</Link>
              </div>
              <ul className="tk-strip">
                {recommended.map((item) => (
                  <li key={item.slug} className="reveal"><TrekCard trek={item} reason={item.reason} /></li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </main>
      <Footer />
    </>
  )
}

// A new trek gets a fresh page state (offer, dates, booking) by keying on the slug
export default function TrekDetailPage() {
  const { slug } = useParams()
  return <TrekDetail key={slug} slug={slug} />
}
