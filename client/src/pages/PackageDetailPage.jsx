// Tour package detail (/packages/:id): photo with key facts, quick facts, inclusions,
// the company behind it with its Trust Score, a booking form and a short FAQ.

import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Footer from '../components/Footer.jsx'
import Crumbs from '../components/page/Crumbs.jsx'
import Faq from '../components/page/Faq.jsx'
import TrustScore from '../components/page/TrustScore.jsx'
import DateInput from '../components/page/DateInput.jsx'
import { Stepper, ICONS } from '../components/page/Fields.jsx'
import { LoadingBlock, ErrorBlock } from '../components/page/States.jsx'
import { useFetch } from '../components/page/useFetch.js'
import { useReveal } from '../components/page/useReveal.js'
import { useBooking, BookingConfirmation } from '../components/page/useBooking.jsx'
import { toIsoDate, addDays, formatDate } from '../components/page/format.js'
import { formatRupees } from '../lib/api.js'
import { useSeo, faqSchema, breadcrumbSchema } from '../lib/seo.js'
import NotFoundPage from './NotFoundPage.jsx'
import './pages.css'

const ADVANCE_SHARE = 0.3

function buildFaq(travelPackage, company) {
  return [
    { question: 'How long is the ' + travelPackage.name + ' package?', answer: 'It runs for ' + travelPackage.days + ' days and ' + travelPackage.nights + ' nights along the route ' + travelPackage.route + '.' },
    { question: 'What does the ' + travelPackage.name + ' include?', answer: 'The price of ' + formatRupees(travelPackage.pricePaisa) + ' per person includes: ' + (travelPackage.includes || []).join(', ') + '.' },
    { question: 'Who operates this package?', answer: company.name + (company.address ? ', based in ' + company.address : '') + ', a travel company approved by SubhaYatri with a Trust Score of ' + Math.round(company.trustScore || 0) + ' out of 100.' },
    { question: 'How is the payment handled?', answer: 'You pay a 30% advance through Khalti. SubhaYatri holds it and releases it to the company only after the tour is marked complete.' },
  ]
}

export default function PackageDetailPage() {
  const { id } = useParams()
  const pageRef = useRef(null)
  const { data, isLoading, error, errorStatus, reload } = useFetch('/packages/' + id)
  const bookingFlow = useBooking()
  const [startDate, setStartDate] = useState(null)
  const [travellers, setTravellers] = useState(2)
  const [notes, setNotes] = useState('')
  const [dateError, setDateError] = useState('')

  let travelPackage = null
  let company = null
  if (data) {
    travelPackage = data.package
    company = data.company || { name: travelPackage.companyName, trustScore: travelPackage.trustScore }
  }

  useReveal(pageRef, [Boolean(travelPackage), bookingFlow.booking ? 1 : 0])

  let faqItems = []
  let jsonLd = []
  let seoTitle = 'Tour Package'
  let seoDescription = 'Nepal tour package from a verified travel company, priced in NPR.'
  if (travelPackage) {
    faqItems = buildFaq(travelPackage, company)
    seoTitle = travelPackage.name + ': ' + travelPackage.days + '-Day ' + travelPackage.type + ' Package'
    seoDescription = travelPackage.name + ' (' + travelPackage.route + '), ' + travelPackage.days + ' days, from ' + formatRupees(travelPackage.pricePaisa) + ' per person by ' + company.name + '. Inclusions, Trust Score and secure Khalti advance.'
    jsonLd = [
      {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: travelPackage.name,
        description: travelPackage.days + '-day ' + travelPackage.type.toLowerCase() + ' tour in Nepal: ' + travelPackage.route + '.',
        image: 'https://subhayatri.com' + (travelPackage.image || '/images/kathmandu.jpg'),
        category: 'Tour package',
        brand: { '@type': 'Organization', name: company.name },
        offers: {
          '@type': 'Offer',
          price: Math.round(travelPackage.pricePaisa / 100),
          priceCurrency: 'NPR',
          availability: 'https://schema.org/InStock',
          url: 'https://subhayatri.com/packages/' + travelPackage.id,
          seller: { '@type': 'Organization', name: company.name },
        },
      },
      breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Tour Packages', path: '/packages' }, { name: travelPackage.name, path: '/packages/' + travelPackage.id }]),
      faqSchema(faqItems),
    ]
  }
  useSeo({ title: seoTitle, description: seoDescription, path: '/packages/' + id, image: travelPackage && travelPackage.image ? travelPackage.image : undefined, jsonLd })

  if (errorStatus === 404 || errorStatus === 400) {
    return <NotFoundPage />
  }
  if (!travelPackage) {
    return (
      <>
        <main className="page page--loading container" ref={pageRef}>
          {isLoading && <LoadingBlock label="Loading the package" rows={4} />}
          {error && <ErrorBlock message={error} onRetry={reload} />}
        </main>
        <Footer />
      </>
    )
  }

  let endDate = null
  if (startDate) {
    endDate = addDays(startDate, travelPackage.days - 1)
  }
  const estimatedTotal = travelPackage.pricePaisa * travellers

  function submitBooking(event) {
    event.preventDefault()
    if (!startDate) {
      setDateError('Choose a start date.')
      return
    }
    setDateError('')
    bookingFlow.createBooking({
      type: 'package',
      packageId: travelPackage.id,
      companyId: travelPackage.companyId,
      startDate: toIsoDate(startDate),
      endDate: toIsoDate(endDate),
      travellers,
      notes: notes.trim(),
    })
  }

  function scrollToBooking(event) {
    event.preventDefault()
    const target = document.getElementById('book')
    window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 40, behavior: 'smooth' })
  }

  return (
    <>
      <main className="page" ref={pageRef}>
        <header className="page-head container">
          <Crumbs items={[{ name: 'Home', path: '/' }, { name: 'Tour Packages', path: '/packages' }, { name: travelPackage.name, path: '/packages/' + travelPackage.id }]} />
          <div className="page-head__grid">
            <div>
              <p className="eyebrow eyebrow--dark reveal">{travelPackage.type} Package</p>
              <h1 className="page-title reveal">{travelPackage.name}</h1>
            </div>
            <div className="dhead__side reveal">
              <p className="dhead__price">{formatRupees(travelPackage.pricePaisa)} <small>per person</small></p>
              <div className="dhead__actions">
                <a href="#book" className="btn btn--accent" onClick={scrollToBooking}>Book This Package</a>
                <Link to="/packages" className="btn btn--outline">All Packages</Link>
              </div>
            </div>
          </div>
        </header>

        <div className="container">
          <figure className="cine reveal">
            <img src={travelPackage.image || '/images/kathmandu.jpg'} alt={travelPackage.name + ': ' + travelPackage.route} fetchpriority="high" />
            <dl className="cine__bar glass">
              <div><dt>Duration</dt><dd>{travelPackage.days} days</dd></div>
              <div><dt>Nights</dt><dd>{travelPackage.nights}</dd></div>
              <div><dt>Type</dt><dd>{travelPackage.type}</dd></div>
              <div><dt>Price</dt><dd>{formatRupees(travelPackage.pricePaisa)}</dd></div>
            </dl>
          </figure>
        </div>

        <section className="pg-section" aria-labelledby="overview-title">
          <div className="container overview">
            <div className="reveal">
              <p className="eyebrow eyebrow--dark">Route and Inclusions</p>
              <h2 className="pg-h2" id="overview-title">What This Package Covers</h2>
              <p className="overview__text">{travelPackage.route}. A {travelPackage.days}-day {travelPackage.type.toLowerCase()} journey run by {company.name}, with the following included in the price:</p>
              <ul className="include-list">
                {(travelPackage.includes || []).map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
            <aside className="qf reveal" aria-labelledby="quick-facts-title">
              <h2 className="qf__title" id="quick-facts-title">Quick Facts</h2>
              <dl>
                <div><dt>Package</dt><dd>{travelPackage.name}</dd></div>
                <div><dt>Route</dt><dd>{travelPackage.route}</dd></div>
                <div><dt>Duration</dt><dd>{travelPackage.days} days, {travelPackage.nights} {travelPackage.nights === 1 ? 'night' : 'nights'}</dd></div>
                <div><dt>Type</dt><dd>{travelPackage.type}</dd></div>
                <div><dt>Operator</dt><dd>{company.name}</dd></div>
                <div><dt>Price</dt><dd>{formatRupees(travelPackage.pricePaisa)} per person</dd></div>
                <div><dt>Advance</dt><dd>30% through Khalti, held until the tour ends</dd></div>
              </dl>
            </aside>
          </div>
        </section>

        <section className="pg-section pg-section--white" aria-labelledby="company-title">
          <div className="container">
            <div className="company reveal">
              <div>
                <p className="eyebrow eyebrow--dark">Operated By</p>
                <h2 className="pg-h2" id="company-title">{company.name}</h2>
                {company.address && <p className="company__address">{company.address}</p>}
              </div>
              <dl className="company__stats">
                <div><dt>Trust rating</dt><dd>{company.trustLabel || 'Verified'}</dd></div>
                <div><dt>Guest rating</dt><dd>{company.rating ? Number(company.rating).toFixed(1) + ' / 5' : 'New'}</dd></div>
                <div><dt>Completed trips</dt><dd>{company.completedTrips || 0}</dd></div>
              </dl>
              <TrustScore score={company.trustScore} />
            </div>
          </div>
        </section>

        <section className="pg-section" id="book" aria-labelledby="book-title">
          <div className="container">
            <div className="sec-head reveal">
              <div>
                <p className="eyebrow eyebrow--dark">Booking</p>
                <h2 className="pg-h2" id="book-title">Request This Package</h2>
              </div>
              <p className="muted-dark">Choose a start date and group size. The company confirms availability after your request.</p>
            </div>
            <div className="book reveal">
              {bookingFlow.booking ? (
                <BookingConfirmation booking={bookingFlow.booking} isPaying={bookingFlow.isPaying} onPay={bookingFlow.payAdvance} error={bookingFlow.error} />
              ) : (
                <form className="book__form" onSubmit={submitBooking} noValidate>
                  <div className="book__main">
                  <div className="book__fields book__fields--light">
                    <DateInput label="Start date" icon={ICONS.calendar} value={startDate} onChange={setStartDate} minDate={addDays(new Date(), 2)} hint="The company confirms the date" error={dateError || bookingFlow.fieldErrors.startDate} />
                    <Stepper label="Travellers" icon={ICONS.people} value={travellers} onChange={setTravellers} min={1} max={20} />
                  </div>
                  <label className="book__notes">
                    <span>Notes for the company (optional)</span>
                    <textarea rows="3" maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Pick-up point, dietary needs, accessibility" />
                  </label>
                  </div>
                    <div className="book__summary">
                    <dl>
                      <div><dt>Dates</dt><dd>{startDate ? formatDate(startDate) + ' – ' + formatDate(endDate) : 'Choose a start date'}</dd></div>
                      <div><dt>Package price</dt><dd>{formatRupees(travelPackage.pricePaisa)} × {travellers}</dd></div>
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
          </div>
        </section>

        <Faq items={faqItems} title={travelPackage.name + ': Common Questions'} />
      </main>
      <Footer />
    </>
  )
}
