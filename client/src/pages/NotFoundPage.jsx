// 404 page: shown for unknown addresses and for treks, packages or hotels that do not exist.

import { useRef } from 'react'
import { Link } from 'react-router-dom'
import Footer from '../components/Footer.jsx'
import { useReveal } from '../components/page/useReveal.js'
import { useNoIndex } from '../components/page/useNoIndex.js'
import { useSeo } from '../lib/seo.js'
import './pages.css'

export default function NotFoundPage() {
  const pageRef = useRef(null)
  useReveal(pageRef)
  useNoIndex()
  useSeo({
    title: 'Page Not Found',
    description: 'The page you requested does not exist on SubhaYatri. Browse Nepal treks, tour packages and hotels instead.',
    path: '/404',
  })

  return (
    <>
      <main className="page center-page" ref={pageRef}>
        <div className="notfound">
          <p className="notfound__code reveal" aria-hidden="true">404</p>
          <h1 className="notfound__title reveal">Page Not Found</h1>
          <p className="page-lead reveal">The address may be mistyped, or the trek, package or hotel is no longer listed.</p>
          <div className="notfound__links reveal">
            <Link to="/" className="btn btn--dark">Return Home</Link>
            <Link to="/treks" className="btn btn--outline">Browse Treks</Link>
            <Link to="/packages" className="btn btn--outline">Tour Packages</Link>
            <Link to="/hotels" className="btn btn--outline">Hotels</Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  )
}
