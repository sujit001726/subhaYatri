// Hero section.
// A centred heading and search.
// Desktop: on scroll the mountain photo grows from nothing to full screen,
// then the next section slides over it. Mobile gets a simple static layout.

import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import SplashButton from './SplashButton.jsx'
import SearchField from './SearchField.jsx'
import DateField from './DateField.jsx'

// Small line icons for the search fields
const ICONS = {
  pin: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>,
  clock: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
  wallet: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M16 12.5h2" /><path d="M3 9h18" /></svg>,
  calendar: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>,
  people: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8" /></svg>,
}

// Search fields change with the selected service tab.
// The first field of each tab shows suggestions; kind decides which type is listed first.
const SEARCH_TABS = [
  {
    id: 'treks',
    label: 'Treks',
    button: 'Find Treks',
    kind: 'Trek',
    search: { label: 'Destination', placeholder: 'Where do you want to trek?', icon: ICONS.pin },
    fields: [
      { label: 'Days', placeholder: '8 days', icon: ICONS.clock },
      { label: 'Budget (Rs)', placeholder: '50,000', icon: ICONS.wallet },
    ],
  },
  {
    id: 'packages',
    label: 'Tour Packages',
    button: 'Find Packages',
    kind: 'Package',
    search: { label: 'Package', placeholder: 'Muktinath, Chitwan, Lumbini', icon: ICONS.pin },
    fields: [
      { label: 'Start Date', type: 'date', icon: ICONS.calendar },
      { label: 'Travellers', placeholder: '2 adults', icon: ICONS.people },
    ],
  },
  {
    id: 'hotels',
    label: 'Hotels',
    button: 'Find Hotels',
    kind: 'Hotel',
    search: { label: 'Location', placeholder: 'Pokhara, Kathmandu, Namche', icon: ICONS.pin },
    fields: [
      { label: 'Check-in', type: 'date', icon: ICONS.calendar },
      { label: 'Guests', placeholder: '2 guests, 1 room', icon: ICONS.people },
    ],
  },
]

export default function Hero() {
  const wrapRef = useRef(null)
  const navigate = useNavigate()
  const [activeTabId, setActiveTabId] = useState('treks')

  let activeTab = SEARCH_TABS[0]
  let activeTabIndex = 0
  for (let index = 0; index < SEARCH_TABS.length; index++) {
    if (SEARCH_TABS[index].id === activeTabId) {
      activeTab = SEARCH_TABS[index]
      activeTabIndex = index
    }
  }

  useGSAP(() => {
    const media = gsap.matchMedia()

    // Entrance when the page loads (all screen sizes)
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const intro = gsap.timeline({ defaults: { ease: 'expo.out' } })
      intro.from('.hero__line', { yPercent: 100, duration: 1.2, stagger: 0.1 })
      intro.from('.hero__reveal', { y: 28, opacity: 0, duration: 1, stagger: 0.08 }, 0.3)
    })

    // Phones: the photo card rises into view as it is reached
    media.add('(max-width: 899px) and (prefers-reduced-motion: no-preference)', () => {
      gsap.from('.hero__frame', {
        y: 60,
        opacity: 0,
        duration: 1.1,
        ease: 'expo.out',
        scrollTrigger: { trigger: '.hero__frame', start: 'top 90%' },
      })
    })

    media.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {

      // Scroll: the photo grows from nothing to full screen
      const grow = gsap.timeline({
        scrollTrigger: {
          trigger: wrapRef.current,
          start: 'top top',
          end: () => '+=' + window.innerHeight * 1.5,
          scrub: 1,
        },
      })
      grow.to('.hero__inner', { scale: 0.94, opacity: 0, ease: 'none', duration: 0.7 }, 0)
      grow.fromTo('.hero__frame', { yPercent: 60, scale: 0 }, { yPercent: 0, scale: 1, borderRadius: 0, ease: 'none', duration: 1 }, 0)
      grow.to('.hero__frame img', { scale: 1, ease: 'none', duration: 1 }, 0)
      // The caption appears only once the photo fills the screen
      grow.from('.caption', { y: 50, opacity: 0, ease: 'power2.out', duration: 0.35 }, 1)

      // Darken the photo while the next section covers it.
      // '.over' sits outside this component, so it is looked up on the whole document.
      const nextSection = document.querySelector('.over')
      gsap.to('.hero__shade', {
        opacity: 0.75,
        ease: 'none',
        scrollTrigger: { trigger: nextSection, start: 'top bottom', end: 'top top', scrub: true },
      })
    })
  }, { scope: wrapRef })

  // Search goes to the listing page of the selected tab, with the typed text as the filter
  function handleSearch(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const searchText = String(formData.get('q') || '').trim()

    let path = '/' + activeTab.id
    if (searchText !== '') {
      path = path + '?q=' + encodeURIComponent(searchText)
    }
    navigate(path)
  }

  return (
    <div className="hero-wrap" ref={wrapRef}>
      <section className="hero">
        <div className="container hero__inner">
          <h1 className="hero__title">
            <span className="hero__mask"><span className="hero__line">Every Journey in Nepal,</span></span>
            <span className="hero__mask"><span className="hero__line">Planned and Verified</span></span>
          </h1>
          <p className="hero__lead hero__reveal">
            Licensed trekking guides, agency tour packages and verified hotels, from the
            Himalaya to the Terai, with every advance protected.
          </p>

          <ul className="hero__stats hero__reveal">
            <li><strong>1,200+</strong> licensed guides</li>
            <li><strong>180</strong> registered agencies</li>
            <li><strong>340</strong> partner hotels</li>
          </ul>

          <div className="finder hero__reveal">
            <div className="finder__tabs" role="tablist" aria-label="What are you looking for" style={{ '--tab-index': activeTabIndex }}>
              <span className="finder__indicator" aria-hidden="true" />
              {SEARCH_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={tab.id === activeTabId}
                  className={tab.id === activeTabId ? 'finder__tab is-active' : 'finder__tab'}
                  onClick={() => setActiveTabId(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <form className="finder__form" onSubmit={handleSearch} key={activeTab.id}>
              <SearchField
                label={activeTab.search.label}
                placeholder={activeTab.search.placeholder}
                icon={activeTab.search.icon}
                preferredKind={activeTab.kind}
              />
              {activeTab.fields.map((field) => {
                if (field.type === 'date') {
                  return <DateField key={field.label} label={field.label} icon={field.icon} />
                }
                return (
                  <label className="field" key={field.label}>
                    <span className="field__label">{field.icon}{field.label}</span>
                    <input type="text" placeholder={field.placeholder} />
                  </label>
                )
              })}
              <SplashButton className="finder__btn" type="submit">{activeTab.button}</SplashButton>
            </form>
          </div>
        </div>

        <div className="hero__frame">
          <img src="/images/hero.jpg" alt="Ama Dablam above the Khumbu valley in Nepal" />
          <div className="hero__caption container">
            <div className="caption">
              <div>
                <p className="caption__label">Featured Peak · Khumbu Region</p>
                <p className="caption__name">Ama Dablam</p>
              </div>
              <dl className="caption__facts">
                <div><dt>Altitude</dt><dd>6,812 m</dd></div>
                <div><dt>Route</dt><dd>Everest Base Camp</dd></div>
                <div><dt>Best Season</dt><dd>Oct – Nov</dd></div>
              </dl>
            </div>
          </div>
        </div>

        <div className="hero__shade" />
      </section>
    </div>
  )
}
