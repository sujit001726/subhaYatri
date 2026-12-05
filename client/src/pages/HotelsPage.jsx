// Hotel listing (/hotels): verified stays across Nepal with a town filter and search.
// The first result is shown wider; ratings come only from guests with a completed stay.

import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Footer from '../components/Footer.jsx'
import Crumbs from '../components/page/Crumbs.jsx'
import Faq from '../components/page/Faq.jsx'
import { ICONS } from '../components/page/Fields.jsx'
import { LoadingBlock, EmptyBlock, ErrorBlock } from '../components/page/States.jsx'
import { useFetch } from '../components/page/useFetch.js'
import { useReveal } from '../components/page/useReveal.js'
import { formatMetres } from '../components/page/format.js'
import { formatRupees } from '../lib/api.js'
import { useSeo, faqSchema, breadcrumbSchema } from '../lib/seo.js'
import './pages.css'

const SEARCH_DELAY_MS = 300

const FAQ_ITEMS = [
  { question: 'Are the hotels on SubhaYatri verified?', answer: 'Yes. Each hotel belongs to a registered business whose hotel service and listing were approved by a SubhaYatri administrator before going live.' },
  { question: 'Who can leave a hotel review?', answer: 'Only guests with a completed booking can review a stay, so every review is marked Verified Booking.' },
  { question: 'How are hotel prices shown?', answer: 'Prices are per room per night in Nepali rupees. The listing shows the lowest room rate; each room type has its own price on the hotel page.' },
]

function HotelCard({ hotel }) {
  let rating = 'New'
  if (hotel.rating) {
    rating = '★ ' + Number(hotel.rating).toFixed(1)
  }
  return (
    <Link to={'/hotels/' + hotel.id} className="tk">
      <div className="tk__media">
        <img src={hotel.image || '/images/hotel-2.jpg'} alt={hotel.name + ', ' + hotel.type.toLowerCase() + ' in ' + hotel.town} loading="lazy" />
        <div className="tk__pills">
          <span className="pill">{hotel.type}</span>
          {hotel.altitude ? <span className="pill pill--light">{formatMetres(hotel.altitude)}</span> : null}
        </div>
      </div>
      <div className="tk__body">
        <div className="tk__row">
          <p className="tk__meta">{hotel.town} · {hotel.district}</p>
          <p className="tk__rating">{rating} {hotel.reviewCount > 0 && <small>({hotel.reviewCount})</small>}</p>
        </div>
        <h2 className="tk__name">{hotel.name}</h2>
        <p className="tk__features">{(hotel.features || []).join(' · ')}</p>
        <div className="tk__foot">
          <p className="tk__price"><small>From</small> {formatRupees(hotel.pricePaisa)} <small>/ night</small></p>
          <span className="tk__link"><span>View Rooms</span><i aria-hidden="true">→</i></span>
        </div>
      </div>
    </Link>
  )
}

export default function HotelsPage() {
  const pageRef = useRef(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const [searchText, setSearchText] = useState(searchParams.get('q') || '')
  const town = searchParams.get('town') || ''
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

  const { data, isLoading, error, reload } = useFetch('/hotels?' + searchParams.toString())

  // Town chips come from the full, unfiltered list so a new town appears automatically
  const allHotels = useFetch('/hotels')
  const towns = []
  if (allHotels.data && allHotels.data.hotels) {
    for (const hotel of allHotels.data.hotels) {
      if (!towns.includes(hotel.town)) {
        towns.push(hotel.town)
      }
    }
  }
  let hotels = []
  if (data && data.hotels) {
    hotels = data.hotels
  }

  useReveal(pageRef, [hotels.length, isLoading, town])

  const itemList = { '@context': 'https://schema.org', '@type': 'ItemList', name: 'Hotels in Nepal', itemListElement: [] }
  for (let index = 0; index < hotels.length; index++) {
    itemList.itemListElement.push({ '@type': 'ListItem', position: index + 1, url: 'https://subhayatri.com/hotels/' + hotels[index].id, name: hotels[index].name })
  }

  useSeo({
    title: 'Hotels and Lodges in Nepal: Verified Stays',
    description: 'Verified hotels, resorts and mountain lodges in Kathmandu, Pokhara, Namche Bazaar, Chitwan and beyond. Nightly prices in NPR and reviews from completed stays only.',
    path: '/hotels',
    jsonLd: [breadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Hotels', path: '/hotels' }]), itemList, faqSchema(FAQ_ITEMS)],
  })

  function clearFilters() {
    setSearchText('')
    setSearchParams(new URLSearchParams(), { replace: true })
  }

  let results
  if (isLoading && !data) {
    results = <LoadingBlock label="Loading hotels" rows={3} />
  } else if (error) {
    results = <ErrorBlock message={error} onRetry={reload} />
  } else if (hotels.length === 0) {
    results = (
      <EmptyBlock title="No Hotels Match" text="Try another town or clear the search to see every verified stay.">
        <button type="button" className="btn btn--dark btn--sm" onClick={clearFilters}>Clear Filters</button>
      </EmptyBlock>
    )
  } else {
    results = (
      <ul className="ht-grid" key={town + queryText}>
        {hotels.map((hotel) => <li key={hotel.id} className="reveal"><HotelCard hotel={hotel} /></li>)}
      </ul>
    )
  }

  return (
    <>
      <main className="page" ref={pageRef}>
        <header className="page-head container">
          <Crumbs items={[{ name: 'Home', path: '/' }, { name: 'Hotels', path: '/hotels' }]} />
          <div className="page-head__grid">
            <div>
              <p className="eyebrow eyebrow--dark reveal">Hotels and Lodges</p>
              <h1 className="page-title reveal">Verified Stays Across Nepal</h1>
            </div>
            <p className="page-lead reveal">
              City hotels, lakeside resorts, jungle lodges and mountain teahouses from approved
              partners. Ratings come only from guests with a completed stay.
            </p>
          </div>
        </header>

        <section className="container" aria-label="Search and filter hotels">
          <form className="searchbar searchbar--single reveal" role="search" onSubmit={(event) => event.preventDefault()}>
            <label className="field searchbar__search" htmlFor="hotel-search">
              <span className="field__label">{ICONS.search}Search</span>
              <input id="hotel-search" type="search" placeholder="Hotel name, town or feature" value={searchText} onChange={(event) => setSearchText(event.target.value)} />
            </label>
          </form>
          <div className="toolbar reveal">
            <div className="chips-row" role="group" aria-label="Filter by town">
              <button type="button" className={town === '' ? 'chip is-active' : 'chip'} aria-pressed={town === ''} onClick={() => updateFilter('town', '')}>All towns</button>
              {towns.map((item) => (
                <button key={item} type="button" className={town === item ? 'chip is-active' : 'chip'} aria-pressed={town === item} onClick={() => updateFilter('town', item)}>{item}</button>
              ))}
            </div>
            <p className="toolbar__count" aria-live="polite">{isLoading ? 'Searching…' : hotels.length + (hotels.length === 1 ? ' stay' : ' stays')}</p>
          </div>
        </section>

        <section className="container results" aria-label="Hotel results">{results}</section>

        <Faq items={FAQ_ITEMS} title="Staying in Nepal: Key Facts" />
      </main>
      <Footer />
    </>
  )
}
