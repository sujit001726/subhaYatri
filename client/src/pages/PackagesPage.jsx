// Tour package listing (/packages): approved agency packages such as pilgrimages and city tours.
// Wide row cards (photo, route and inclusions, then duration and price) with a type filter and search.

import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Footer from '../components/Footer.jsx'
import Crumbs from '../components/page/Crumbs.jsx'
import Faq from '../components/page/Faq.jsx'
import { ICONS } from '../components/page/Fields.jsx'
import { LoadingBlock, EmptyBlock, ErrorBlock } from '../components/page/States.jsx'
import { useFetch } from '../components/page/useFetch.js'
import { useReveal } from '../components/page/useReveal.js'
import { formatRupees } from '../lib/api.js'
import { useSeo, faqSchema, breadcrumbSchema } from '../lib/seo.js'
import './pages.css'

const SEARCH_DELAY_MS = 300

const FAQ_ITEMS = [
  { question: 'Who runs the tour packages on SubhaYatri?', answer: 'Each package is run by a registered Nepali travel company whose tour service has been approved by a SubhaYatri administrator. New packages are reviewed before they are listed.' },
  { question: 'What is included in a package price?', answer: 'Inclusions are listed on every package, for example flights, ground transport, hotels, meals and a local guide. Prices are per person in Nepali rupees.' },
  { question: 'How do I pay for a tour package?', answer: 'You request a booking and pay a 30% advance through Khalti. SubhaYatri holds the advance and releases it to the company after the tour is completed.' },
]

function PackageRow({ travelPackage }) {
  let image = travelPackage.image
  if (!image) {
    image = '/images/kathmandu.jpg'
  }
  let includes = travelPackage.includes || []
  if (includes.length > 4) {
    includes = includes.slice(0, 4)
  }

  return (
    <Link to={'/packages/' + travelPackage.id} className="pk">
      <div className="pk__media">
        <img src={image} alt={travelPackage.name + ' tour: ' + travelPackage.route} loading="lazy" />
        <span className="pill">{travelPackage.type}</span>
      </div>
      <div className="pk__body">
        <p className="pk__route">{travelPackage.route}</p>
        <h2 className="pk__name">{travelPackage.name}</h2>
        <ul className="pk__includes">
          {includes.map((item) => <li key={item}>{item}</li>)}
        </ul>
        <p className="pk__company">
          <span className="verified-dot" aria-hidden="true">✓</span>
          <span>By <strong>{travelPackage.companyName}</strong>{travelPackage.trustScore !== null && travelPackage.trustScore !== undefined ? ' · Trust Score ' + Math.round(travelPackage.trustScore) : ''}</span>
        </p>
      </div>
      <div className="pk__side">
        <p className="pk__days"><strong>{travelPackage.days} days</strong>{travelPackage.nights} {travelPackage.nights === 1 ? 'night' : 'nights'}</p>
        <div>
          <p className="pk__price">{formatRupees(travelPackage.pricePaisa)}<small>per person</small></p>
        </div>
        <span className="tk__link"><span>View Package</span><i aria-hidden="true">→</i></span>
      </div>
    </Link>
  )
}

export default function PackagesPage() {
  const pageRef = useRef(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const [searchText, setSearchText] = useState(searchParams.get('q') || '')
  const type = searchParams.get('type') || ''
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

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchText.trim() !== queryText) {
        updateFilter('q', searchText.trim())
      }
    }, SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [searchText])

  const { data, isLoading, error, reload } = useFetch('/packages?' + searchParams.toString())

  // Type chips come from the full list so a new package type appears automatically
  const allPackages = useFetch('/packages')
  const types = []
  if (allPackages.data && allPackages.data.packages) {
    for (const item of allPackages.data.packages) {
      if (!types.includes(item.type)) {
        types.push(item.type)
      }
    }
  }
  let packages = []
  if (data && data.packages) {
    packages = data.packages
  }

  useReveal(pageRef, [packages.length, isLoading])

  const itemList = { '@context': 'https://schema.org', '@type': 'ItemList', name: 'Tour packages in Nepal', itemListElement: [] }
  for (let index = 0; index < packages.length; index++) {
    itemList.itemListElement.push({ '@type': 'ListItem', position: index + 1, url: 'https://subhayatri.com/packages/' + packages[index].id, name: packages[index].name })
  }

  useSeo({
    title: 'Tour Packages in Nepal from Verified Agencies',
    description: 'Curated Nepal holiday packages from approved travel companies: pilgrimages such as Muktinath Yatra, cultural tours and wildlife safaris, priced per person in NPR.',
    path: '/packages',
    jsonLd: [breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Tour Packages', path: '/packages' }]), itemList, faqSchema(FAQ_ITEMS)],
  })

  function clearFilters() {
    setSearchText('')
    setSearchParams(new URLSearchParams(), { replace: true })
  }

  let results
  if (isLoading && !data) {
    results = <LoadingBlock label="Loading packages" rows={3} />
  } else if (error) {
    results = <ErrorBlock message={error} onRetry={reload} />
  } else if (packages.length === 0) {
    results = (
      <EmptyBlock title="No Packages Match" text="Try another package type or clear the search.">
        <button type="button" className="btn btn--dark btn--sm" onClick={clearFilters}>Clear Filters</button>
      </EmptyBlock>
    )
  } else {
    results = (
      <ul className="pk-list">
        {packages.map((item) => <li key={item.id} className="reveal"><PackageRow travelPackage={item} /></li>)}
      </ul>
    )
  }

  return (
    <>
      <main className="page" ref={pageRef}>
        <header className="page-head container">
          <Crumbs items={[{ name: 'Home', path: '/' }, { name: 'Tour Packages', path: '/packages' }]} />
          <div className="page-head__grid">
            <div>
              <p className="eyebrow eyebrow--dark reveal">Curated Holidays</p>
              <h1 className="page-title reveal">Tour Packages in Nepal</h1>
            </div>
            <p className="page-lead reveal">
              Pilgrimages, cultural circuits and wildlife journeys from travel companies approved by
              SubhaYatri. Every package lists its route, inclusions and price per person.
            </p>
          </div>
        </header>

        <section className="container" aria-label="Search and filter packages">
          <form className="searchbar searchbar--single reveal" role="search" onSubmit={(event) => event.preventDefault()}>
            <label className="field searchbar__search" htmlFor="package-search">
              <span className="field__label">{ICONS.search}Search</span>
              <input id="package-search" type="search" placeholder="Package name or destination, for example Muktinath" value={searchText} onChange={(event) => setSearchText(event.target.value)} />
            </label>
          </form>
          <div className="toolbar reveal">
            <div className="chips-row" role="group" aria-label="Package type">
              <button type="button" className={type === '' ? 'chip is-active' : 'chip'} aria-pressed={type === ''} onClick={() => updateFilter('type', '')}>All types</button>
              {types.map((item) => (
                <button key={item} type="button" className={type === item ? 'chip is-active' : 'chip'} aria-pressed={type === item} onClick={() => updateFilter('type', item)}>{item}</button>
              ))}
            </div>
            <p className="toolbar__count" aria-live="polite">{isLoading ? 'Searching…' : packages.length + (packages.length === 1 ? ' package' : ' packages')}</p>
          </div>
        </section>

        <section className="container results" aria-label="Package results">{results}</section>

        <Faq items={FAQ_ITEMS} title="Booking a Tour Package" />
      </main>
      <Footer />
    </>
  )
}
