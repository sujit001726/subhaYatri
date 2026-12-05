// Home page: hero, statement, treks, packages, hotels, steps and reviews.

import Hero from '../components/Hero.jsx'
import Statement from '../components/Statement.jsx'
import Treks from '../components/Treks.jsx'
import Process from '../components/Process.jsx'
import Packages from '../components/Packages.jsx'
import Hotels from '../components/Hotels.jsx'
import Reviews from '../components/Reviews.jsx'
import Footer from '../components/Footer.jsx'
import { useSeo } from '../lib/seo.js'

const ORGANIZATION = {
  '@context': 'https://schema.org',
  '@type': 'TravelAgency',
  name: 'SubhaYatri',
  url: 'https://subhayatri.com',
  description: 'Nepal travel platform for licensed trekking guides, agency tour packages and verified hotels with protected payments.',
  areaServed: 'Nepal',
  currenciesAccepted: 'NPR',
}

export default function Landing() {
  useSeo({
    title: 'Treks, Tour Packages and Hotels in Nepal',
    description: 'Plan and book Nepal treks with licensed guides, agency tour packages and verified hotels. Permits, fees and altitude checks included; payments held until your trip ends.',
    path: '/',
    jsonLd: [ORGANIZATION],
  })

  return (
    <>
      <main>
        <Hero />
        <div className="over">
          <Statement />
          <Treks />
          <Packages />
          <Hotels />
          <Process />
          <Reviews />
        </div>
      </main>
      <Footer />
    </>
  )
}
