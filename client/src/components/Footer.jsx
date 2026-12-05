// Closing call to action on a large photo, then the footer with a big wordmark.

import { useRef } from 'react'
import gsap from 'gsap'
import { Link } from 'react-router-dom'
import { useGSAP } from '@gsap/react'

export default function Footer() {
  const footerRef = useRef(null)

  useGSAP(() => {
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      // The photo settles from a slight zoom as it scrolls into view
      gsap.fromTo('.cta__img', { scale: 1.15 }, {
        scale: 1,
        ease: 'none',
        scrollTrigger: { trigger: '.cta', start: 'top bottom', end: 'bottom bottom', scrub: true },
      })
    })
  }, { scope: footerRef })

  return (
    <footer className="footer" ref={footerRef}>
      <div className="container">
        <div className="cta">
          <img className="cta__img" src="/images/manaslu.jpg" alt="Trekker looking at the Manaslu range" loading="lazy" />
          <div className="cta__content">
            <h2 className="cta__title">Plan Your Journey With Confidence</h2>
            <p className="cta__text">Treks, tour packages and hotels from verified partners, with protected payments from the first enquiry to the last day.</p>
            <div className="cta__actions">
              <Link to="/plan" className="btn btn--accent">Start Planning</Link>
              <Link to="/register?type=business" className="btn btn--light">Register Your Business</Link>
            </div>
          </div>
        </div>

        <div className="footer__cols">
          <div>
            <p className="footer__head">Travellers</p>
            <Link to="/treks">Treks</Link>
            <Link to="/packages">Tour Packages</Link>
            <Link to="/hotels">Hotels</Link>
            <Link to="/plan">Plan a Trek</Link>
            <Link to="/#reviews">Reviews</Link>
          </div>
          <div>
            <p className="footer__head">Partners</p>
            <Link to="/register?type=business">Register a Company</Link>
            <Link to="/register?type=guide">Register as a Guide</Link>
            <Link to="/dashboard">Partner Dashboard</Link>
          </div>
          <div>
            <p className="footer__head">Company</p>
            <Link to="/#how">How It Works</Link>
            <Link to="/login">Sign In</Link>
            <a href="/llms.txt">About This Site</a>
          </div>
          <p className="footer__note">Payments currently run in Khalti test mode.<br />© 2026 SubhaYatri</p>
        </div>

        <p className="wordmark" aria-hidden="true">SubhaYatri</p>
      </div>
    </footer>
  )
}
