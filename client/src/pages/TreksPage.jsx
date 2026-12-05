// Trek listing (/treks): search, filters (region, level, days, budget in NPR) and a card grid.
// Filters live in the address bar, so a filtered list can be shared or bookmarked.

import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Footer from '../components/Footer.jsx'
import Crumbs from '../components/page/Crumbs.jsx'
import Faq from '../components/page/Faq.jsx'
import TrekCard from '../components/page/TrekCard.jsx'
import { SelectField, ICONS } from '../components/page/Fields.jsx'
import { LoadingBlock, EmptyBlock, ErrorBlock } from '../components/page/States.jsx'
import { useFetch } from '../components/page/useFetch.js'
import { useReveal } from '../components/page/useReveal.js'
import { useSeo, faqSchema, breadcrumbSchema } from '../lib/seo.js'
import './pages.css'

const REGIONS = ['Khumbu', 'Annapurna', 'Langtang', 'Gorkha', 'Mustang']
const LEVELS = ['Easy', 'Moderate', 'Challenging']
const SEARCH_DELAY_MS = 300

const REGION_OPTIONS = [{ value: '', label: 'All regions' }]
for (const region of REGIONS) {
  REGION_OPTIONS.push({ value: region, label: region })
}

const DAY_OPTIONS = [
  { value: '', label: 'Any length' },
  { value: '8', label: 'Up to 8 days' },
  { value: '12', label: 'Up to 12 days' },
  { value: '15', label: 'Up to 15 days' },
]

// Budget values are in paisa (Rs 1 = 100 paisa), as the API expects
const BUDGET_OPTIONS = [
  { value: '', label: 'Any budget' },
  { value: '7500000', label: 'Up to Rs 75,000' },
  { value: '12500000', label: 'Up to Rs 1,25,000' },
  { value: '15000000', label: 'Up to Rs 1,50,000' },
  { value: '20000000', label: 'Up to Rs 2,00,000' },
]

const SORT_OPTIONS = [
  { value: 'name', label: 'Name' },
  { value: 'price', label: 'Price, low to high' },
  { value: 'days', label: 'Duration, shortest' },
  { value: 'altitude', label: 'Altitude, highest' },
]

const FAQ_ITEMS = [
  { question: 'Do I need a licensed guide to trek in Nepal?', answer: 'Yes. Since 1 April 2023 the Nepal Tourism Board requires foreign trekkers in national parks and conservation areas to trek with a licensed guide. Restricted areas such as Manaslu and Upper Mustang also require a group of at least two trekkers.' },
  { question: 'When is the best season for trekking in Nepal?', answer: 'The main seasons are March to May and October to November, when skies are clearest and passes are usually open. December to February is colder with snow on high passes; June to September is the monsoon.' },
  { question: 'What does the listed trek price include?', answer: 'The listed price is the starting price per person from a verified partner. Permit fees are shown separately on each trek page by nationality, and the exact total is calculated when you request a booking.' },
  { question: 'How is my payment protected?', answer: 'You pay a 30% advance through Khalti. SubhaYatri holds it and releases it to the partner only after the trip is marked complete.' },
]

function sortTreks(treks, sortBy) {
  const sorted = treks.slice()
  sorted.sort((first, second) => {
    if (sortBy === 'price') {
      return first.pricePaisa - second.pricePaisa
    }
    if (sortBy === 'days') {
      return first.days - second.days
    }
    if (sortBy === 'altitude') {
      return second.maxAltitude - first.maxAltitude
    }
    return first.name.localeCompare(second.name)
  })
  return sorted
}

export default function TreksPage() {
  const pageRef = useRef(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const [searchText, setSearchText] = useState(searchParams.get('q') || '')
  const [sortBy, setSortBy] = useState('name')

  const region = searchParams.get('region') || ''
  const level = searchParams.get('level') || ''
  const maxDays = searchParams.get('maxDays') || ''
  const maxPrice = searchParams.get('maxPrice') || ''
  const queryText = searchParams.get('q') || ''

  function updateFilter(name, value) {
    const next = new URLSearchParams(searchParams)
    if (value) {
      next.set(name, value)
    } else {
      next.delete(name)
    }
    setSearchParams(next, { replace: true })
  }

  // Wait until typing pauses before searching
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchText.trim() !== queryText) {
        updateFilter('q', searchText.trim())
      }
    }, SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [searchText])

  function clearFilters() {
    setSearchText('')
    setSearchParams(new URLSearchParams(), { replace: true })
  }

  const { data, isLoading, error, reload } = useFetch('/treks?' + searchParams.toString())
  let treks = []
  if (data && data.treks) {
    treks = sortTreks(data.treks, sortBy)
  }

  useReveal(pageRef, [treks.length, isLoading])

  const itemList = { '@context': 'https://schema.org', '@type': 'ItemList', name: 'Treks in Nepal', itemListElement: [] }
  for (let index = 0; index < treks.length; index++) {
    itemList.itemListElement.push({ '@type': 'ListItem', position: index + 1, url: 'https://subhayatri.com/treks/' + treks[index].slug, name: treks[index].name })
  }

  useSeo({
    title: 'Treks in Nepal: Routes, Permits and Prices in NPR',
    description: 'Compare Nepal treks including Everest Base Camp, Annapurna Circuit, Gokyo, Langtang, Manaslu and Upper Mustang. Filter by region, difficulty, days and budget in NPR.',
    path: '/treks',
    jsonLd: [
      breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Treks', path: '/treks' }]),
      itemList,
      faqSchema(FAQ_ITEMS),
    ],
  })

  const hasFilters = region || level || maxDays || maxPrice || queryText

  let results
  if (isLoading && !data) {
    results = <LoadingBlock label="Loading treks" rows={3} />
  } else if (error) {
    results = <ErrorBlock message={error} onRetry={reload} />
  } else if (treks.length === 0) {
    results = (
      <EmptyBlock title="No Treks Match These Filters" text="Widen the budget or number of days, or clear the filters to see every route.">
        <button type="button" className="btn btn--dark btn--sm" onClick={clearFilters}>Clear Filters</button>
      </EmptyBlock>
    )
  } else {
    results = (
      <ul className="tk-grid">
        {treks.map((trek) => (
          <li key={trek.id} className="reveal"><TrekCard trek={trek} /></li>
        ))}
      </ul>
    )
  }

  let countText = treks.length + ' routes'
  if (treks.length === 1) {
    countText = '1 route'
  }

  return (
    <>
      <main className="page" ref={pageRef}>
        <header className="page-head container">
          <Crumbs items={[{ name: 'Home', path: '/' }, { name: 'Treks', path: '/treks' }]} />
          <div className="page-head__grid">
            <div>
              <p className="eyebrow eyebrow--dark reveal">Trekking Routes</p>
              <h1 className="page-title reveal">Treks in Nepal</h1>
            </div>
            <p className="page-lead reveal">
              Six verified routes with daily sleeping altitudes, permit fees by nationality and the
              licensed-guide rule stated on every itinerary. Prices are per person in Nepali rupees.
            </p>
          </div>
        </header>

        <section className="container" aria-label="Search and filter treks">
          <form className="searchbar reveal" role="search" onSubmit={(event) => event.preventDefault()}>
            <label className="field searchbar__search" htmlFor="trek-search">
              <span className="field__label">{ICONS.search}Search</span>
              <input id="trek-search" type="search" placeholder="Trek, region or highlight" value={searchText} onChange={(event) => setSearchText(event.target.value)} />
            </label>
            <SelectField id="trek-region" label="Region" icon={ICONS.pin} value={region} onChange={(value) => updateFilter('region', value)} options={REGION_OPTIONS} />
            <SelectField id="trek-days" label="Duration" icon={ICONS.clock} value={maxDays} onChange={(value) => updateFilter('maxDays', value)} options={DAY_OPTIONS} />
            <SelectField id="trek-budget" label="Budget" icon={ICONS.wallet} value={maxPrice} onChange={(value) => updateFilter('maxPrice', value)} options={BUDGET_OPTIONS} />
          </form>

          <div className="toolbar reveal">
            <div className="chips-row" role="group" aria-label="Difficulty">
              <button type="button" className={level === '' ? 'chip is-active' : 'chip'} aria-pressed={level === ''} onClick={() => updateFilter('level', '')}>All levels</button>
              {LEVELS.map((item) => (
                <button key={item} type="button" className={level === item ? 'chip is-active' : 'chip'} aria-pressed={level === item} onClick={() => updateFilter('level', item)}>
                  {item}
                </button>
              ))}
            </div>
            <div className="toolbar__right">
              <p className="toolbar__count" aria-live="polite">{isLoading ? 'Searching…' : countText}</p>
              <label className="sort">
                <span>Sort by</span>
                <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                  {SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
              {hasFilters && <button type="button" className="link-btn" onClick={clearFilters}>Clear filters</button>}
            </div>
          </div>
        </section>

        <section className="container results" aria-label="Trek results">
          {results}
        </section>

        <Faq items={FAQ_ITEMS} title="Trekking in Nepal: Key Facts" />
      </main>
      <Footer />
    </>
  )
}
