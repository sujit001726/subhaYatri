// Itinerary generator (/plan): choose a trek, start date, nationality and group size,
// then POST /itinerary returns a dated day-by-day plan with altitude warnings, permits,
// a cost breakdown in NPR and the guide rule. Signed-in plans are saved by the server.

import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Footer from '../components/Footer.jsx'
import Crumbs from '../components/page/Crumbs.jsx'
import Faq from '../components/page/Faq.jsx'
import DateInput from '../components/page/DateInput.jsx'
import { SelectField, Stepper, ICONS } from '../components/page/Fields.jsx'
import { LoadingBlock, ErrorBlock } from '../components/page/States.jsx'
import { useFetch } from '../components/page/useFetch.js'
import { useReveal } from '../components/page/useReveal.js'
import { formatNpr, formatMetres, formatDate, toIsoDate } from '../components/page/format.js'
import { api, formatRupees } from '../lib/api.js'
import { useAuth } from '../lib/auth.jsx'
import { useSeo, faqSchema, breadcrumbSchema } from '../lib/seo.js'
import './pages.css'

const NATIONALITY_OPTIONS = [
  { value: 'foreign', label: 'Foreign national' },
  { value: 'saarc', label: 'SAARC national' },
  { value: 'nepali', label: 'Nepali citizen' },
]
const NATIONALITY_NAMES = { foreign: 'Foreign national', saarc: 'SAARC national', nepali: 'Nepali citizen' }

const FAQ_ITEMS = [
  { question: 'How does the SubhaYatri itinerary generator work?', answer: 'It takes the verified day-by-day route for the chosen trek, dates every day from your start date, checks each night against the 500 m sleeping-altitude guideline above 3,000 m and adds permit fees for your nationality.' },
  { question: 'Why do permit fees change with nationality?', answer: 'Nepal sets separate permit fees for foreign nationals, SAARC nationals and Nepali citizens. The generator applies the correct rate for each permit on the route.' },
  { question: 'Is the generated cost final?', answer: 'No. It is an estimate from the base trek price and current permit fees. The final price comes from the partner you book with and is confirmed by the server when you request a booking.' },
]

export default function PlanPage() {
  const pageRef = useRef(null)
  const resultRef = useRef(null)
  const [searchParams] = useSearchParams()
  const { user } = useAuth()
  const treksRequest = useFetch('/treks')

  const [trekSlug, setTrekSlug] = useState(searchParams.get('trek') || '')
  const [startDate, setStartDate] = useState(null)
  const [nationality, setNationality] = useState('foreign')
  const [travellers, setTravellers] = useState(2)
  const [plan, setPlan] = useState(null)
  const [isSaved, setIsSaved] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  let treks = []
  if (treksRequest.data && treksRequest.data.treks) {
    treks = treksRequest.data.treks
  }
  const trekOptions = [{ value: '', label: 'Choose a trek' }]
  for (const trek of treks) {
    trekOptions.push({ value: trek.slug, label: trek.name + ' · ' + trek.days + ' days' })
  }

  useReveal(pageRef, [plan ? plan.trek.slug + plan.startDate + plan.travellers + plan.nationality : '', treks.length])

  // Bring the new plan into view once it renders
  useEffect(() => {
    if (plan && resultRef.current) {
      const top = resultRef.current.getBoundingClientRect().top + window.scrollY - 96
      window.scrollTo({ top, behavior: 'smooth' })
    }
  }, [plan])

  useSeo({
    title: 'Nepal Trek Itinerary Generator: Permits, Altitude and Cost',
    description: 'Generate a dated day-by-day Nepal trek plan with altitude warnings, permit fees for foreign, SAARC and Nepali trekkers, the guide rule and a cost breakdown in NPR.',
    path: '/plan',
    jsonLd: [breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Plan a Trek', path: '/plan' }]), faqSchema(FAQ_ITEMS)],
  })

  async function generatePlan(event) {
    event.preventDefault()
    const errors = {}
    if (!trekSlug) {
      errors.trekSlug = 'Choose a trek.'
    }
    if (!startDate) {
      errors.startDate = 'Choose a start date.'
    }
    setFieldErrors(errors)
    setError('')
    if (Object.keys(errors).length > 0) {
      return
    }

    setIsGenerating(true)
    try {
      const data = await api('/itinerary', {
        method: 'POST',
        body: { trekSlug, startDate: toIsoDate(startDate), nationality, travellers },
      })
      setPlan(data.plan)
      setIsSaved(Boolean(data.savedId))
    } catch (requestError) {
      setError(requestError.message)
      setFieldErrors(requestError.fields || {})
    } finally {
      setIsGenerating(false)
    }
  }

  let highest = 0
  if (plan) {
    for (const day of plan.days) {
      if (day.sleepAltitude > highest) {
        highest = day.sleepAltitude
      }
    }
  }

  return (
    <>
      <main className="page" ref={pageRef}>
        <header className="page-head container">
          <Crumbs items={[{ name: 'Home', path: '/' }, { name: 'Plan a Trek', path: '/plan' }]} />
          <div className="page-head__grid">
            <div>
              <p className="eyebrow eyebrow--dark reveal">Itinerary Generator</p>
              <h1 className="page-title reveal">Plan Your Trek</h1>
            </div>
            <p className="page-lead reveal">
              A dated day-by-day plan from the verified route database, with altitude checks, permit
              fees for your nationality, the licensed-guide rule and an estimated cost in NPR.
            </p>
          </div>
        </header>

        <section className="container" aria-label="Itinerary details">
          {treksRequest.error ? (
            <ErrorBlock message={treksRequest.error} onRetry={treksRequest.reload} />
          ) : (
            <form className="planner reveal" onSubmit={generatePlan} noValidate>
              <SelectField id="plan-trek" label="Trek" icon={ICONS.mountain} value={trekSlug} onChange={setTrekSlug} options={trekOptions} error={fieldErrors.trekSlug} />
              <DateInput label="Start date" icon={ICONS.calendar} value={startDate} onChange={setStartDate} error={fieldErrors.startDate} />
              <SelectField id="plan-nationality" label="Nationality" icon={ICONS.flag} value={nationality} onChange={setNationality} options={NATIONALITY_OPTIONS} error={fieldErrors.nationality} />
              <Stepper label="Travellers" icon={ICONS.people} value={travellers} onChange={setTravellers} min={1} max={20} />
              <button type="submit" className="btn btn--accent planner__btn" disabled={isGenerating}>
                {isGenerating ? 'Generating…' : 'Generate Plan'}
              </button>
            </form>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          {!user && <p className="planner__note reveal">Sign in to save generated plans to your dashboard.</p>}
        </section>

        <section className="container results" ref={resultRef} aria-live="polite" aria-label="Generated plan">
          {isGenerating && !plan && <LoadingBlock label="Generating your plan" rows={5} />}

          {!plan && !isGenerating && (
            <ul className="plan-intro reveal">
              <li><strong>Dated Itinerary</strong><span>Every night of the route with its place, date and sleeping altitude.</span></li>
              <li><strong>Altitude Check</strong><span>Nights that climb more than 500 m above 3,000 m are flagged with advice.</span></li>
              <li><strong>Permits and Cost</strong><span>Fees for your nationality and group, plus the trek price, totalled in NPR.</span></li>
            </ul>
          )}

          {plan && (
            <div className="plan">
              <div className="plan__summary">
                <div className="plan__card reveal">
                  <p className="eyebrow eyebrow--dark">{isSaved ? 'Saved to Your Dashboard' : 'Generated Plan'}</p>
                  <h2 className="plan__title">{plan.trek.name}: {plan.days.length}-Day Plan</h2>
                  <dl className="plan__facts">
                    <div><dt>Dates</dt><dd>{formatDate(plan.startDate)} – {formatDate(plan.endDate)}</dd></div>
                    <div><dt>Travellers</dt><dd>{plan.travellers}</dd></div>
                    <div><dt>Nationality</dt><dd>{NATIONALITY_NAMES[plan.nationality]}</dd></div>
                    <div><dt>Highest night</dt><dd>{formatMetres(highest)}</dd></div>
                  </dl>
                </div>
                <div className="plan__card plan__card--dark reveal">
                  <h2>Estimated Cost</h2>
                  <dl className="cost">
                    <div><dt>Trek ({plan.travellers} × base price)</dt><dd>{formatRupees(plan.costBreakdown.trekPaisa)}</dd></div>
                    <div><dt>Permits ({formatNpr(plan.permitTotalNpr)})</dt><dd>{formatRupees(plan.costBreakdown.permitsPaisa)}</dd></div>
                    <div className="cost__total"><dt>Total</dt><dd>{formatRupees(plan.costBreakdown.totalPaisa)}</dd></div>
                  </dl>
                  <div className="plan__cta">
                    <Link to={'/treks/' + plan.trek.slug + '#book'} className="btn btn--accent">Book This Trek</Link>
                    <Link to={'/treks/' + plan.trek.slug} className="btn btn--outline">Trek Details</Link>
                  </div>
                </div>
              </div>

              <div className="plan__grid">
                <div className="plan__card reveal">
                  <h3>Day by Day</h3>
                  <ol>
                    {plan.days.map((day) => {
                      let gainText = 'Same altitude'
                      let gainClass = ''
                      if (day.gain > 0) {
                        gainText = '+' + formatMetres(day.gain)
                        gainClass = 'is-up'
                      } else if (day.gain < 0) {
                        gainText = '−' + formatMetres(Math.abs(day.gain))
                      }
                      if (day.dayNo === 1) {
                        gainText = 'Start'
                      }
                      return (
                        <li key={day.dayNo} className="pday">
                          <span className="pday__num">Day {String(day.dayNo).padStart(2, '0')}<span className="pday__date">{formatDate(day.date)}</span></span>
                          <span className="pday__place">
                            {day.place}
                            {day.warning && <span className="pday__warn">{day.warning}</span>}
                          </span>
                          <span className="pday__alt">{formatMetres(day.sleepAltitude)}<small className={gainClass}>{gainText}</small></span>
                        </li>
                      )
                    })}
                  </ol>
                </div>

                <div className="plan__side">
                  <div className="plan__card reveal">
                    <h3>Guide Rule</h3>
                    <div className="guide-rule">
                      <span className={plan.guideRequired ? 'guide-rule__badge' : 'guide-rule__badge is-optional'}>{plan.guideRequired ? 'Required' : 'Optional'}</span>
                      <p>{plan.guideNote}</p>
                    </div>
                  </div>
                  <div className="plan__card reveal">
                    <h3>Altitude Warnings</h3>
                    {plan.altitudeWarnings.length === 0 ? (
                      <p className="muted-dark">No night exceeds the 500 m guideline on this plan.</p>
                    ) : (
                      <ul className="warn-list">
                        {plan.altitudeWarnings.map((warning) => <li key={warning}>{warning}</li>)}
                      </ul>
                    )}
                  </div>
                  <div className="plan__card reveal">
                    <h3>Permits per Person</h3>
                    <ul className="permit-list">
                      {plan.permits.map((permit) => (
                        <li key={permit.name}><span>{permit.name}</span><span>{permit.feeNpr > 0 ? formatNpr(permit.feeNpr) : 'Free'}</span></li>
                      ))}
                    </ul>
                    {plan.notes && plan.notes.length > 0 && (
                      <ul className="plan__notes">
                        {plan.notes.map((note) => <li key={note}>{note}</li>)}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        <Faq items={FAQ_ITEMS} title="How the Planner Works" />
      </main>
      <Footer />
    </>
  )
}

