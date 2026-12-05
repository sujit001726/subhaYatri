// Featured treks gallery.
// Desktop: the section pins and vertical scrolling moves the cards sideways.
// Mobile and reduced motion: a normal horizontal swipe.

import { useRef } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { treks } from '../data.js'

export default function Treks() {
  const sectionRef = useRef(null)
  const trackRef = useRef(null)

  useGSAP(() => {
    const media = gsap.matchMedia()

    // Pinned horizontal scroll on every screen size (phones included)
    media.add('(prefers-reduced-motion: no-preference)', () => {
      // How far the track must move so the last card reaches the screen edge
      function getScrollDistance() {
        return trackRef.current.scrollWidth - window.innerWidth
      }

      const slide = gsap.to(trackRef.current, {
        x: () => -getScrollDistance(),
        ease: 'none',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: () => '+=' + getScrollDistance(),
          pin: true,
          scrub: 0.8,
          invalidateOnRefresh: true,
        },
      })

      gsap.to('.treks__bar i', {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: () => '+=' + getScrollDistance(),
          scrub: true,
        },
      })

      // Each photo drifts a little inside its card for depth
      const images = gsap.utils.toArray('.tcard__img')
      for (const image of images) {
        gsap.fromTo(image, { xPercent: -6 }, {
          xPercent: 6,
          ease: 'none',
          scrollTrigger: {
            trigger: image.parentElement,
            containerAnimation: slide,
            start: 'left right',
            end: 'right left',
            scrub: true,
          },
        })
      }
    })
  }, { scope: sectionRef })

  return (
    <section className="treks" id="treks" ref={sectionRef}>
      {/* Phones: the heading stays on top while only the cards move sideways */}
      <header className="treks__head container">
        <p className="eyebrow">Featured routes</p>
        <h2 className="h2">Nepal's Most Requested Treks</h2>
        <p className="muted">Permits, guide rules, fees and a daily altitude profile in every itinerary.</p>
        <div className="treks__bar" aria-hidden="true"><i /></div>
      </header>

      <div className="treks__track" ref={trackRef}>
        <div className="treks__intro">
          <p className="eyebrow">Featured routes</p>
          <h2 className="h2">Nepal's Most Requested Treks</h2>
          <p className="muted">
            Each itinerary includes permit requirements, guide regulations,
            nationality-based fees and a daily altitude profile.
          </p>
          <div className="treks__bar" aria-hidden="true"><i /></div>
        </div>

        {treks.map((trek, index) => {
          const cardNumber = String(index + 1).padStart(2, '0')
          return (
            <Link className="tcard" key={trek.slug} to={'/treks/' + trek.slug}>
              <div className="tcard__media">
                <img className="tcard__img" src={trek.image} alt={`${trek.name}, ${trek.region} region`} loading="lazy" />
              </div>
              <span className="tcard__num">{cardNumber}</span>
              <span className="tcard__level">{trek.level}</span>
              <div className="tcard__body glass">
                <p className="tcard__region">{trek.region} · {trek.days} days</p>
                <h3 className="tcard__name">{trek.name}</h3>
                <dl className="tcard__meta">
                  <div><dt>Max altitude</dt><dd>{trek.maxAlt}</dd></div>
                  <div><dt>From</dt><dd>Rs {trek.price}</dd></div>
                </dl>
                <span className="tcard__arrow" aria-hidden="true">→</span>
              </div>
            </Link>
          )
        })}

        <Link to="/treks" className="treks__more">
          <span>View all routes</span>
          <strong>40+</strong>
          <span aria-hidden="true" className="treks__more-arrow">→</span>
        </Link>
      </div>
    </section>
  )
}
