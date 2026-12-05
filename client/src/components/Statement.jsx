// "Why SubhaYatri" statement.
// Each word brightens as the reader scrolls, followed by four key facts.

import { useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'

const STATEMENT =
  "Tourism in Nepal is growing faster than the systems that protect travellers. SubhaYatri verifies every guide, holds each advance until the trip is complete, and monitors the trail with you."

const pillars = [
  { big: 'Licence check', small: 'OCR extraction with manual admin approval' },
  { big: 'Protected advance', small: 'Released to the agency after trip completion' },
  { big: '24-hour alert', small: 'Raised automatically when no check-in is received' },
  { big: 'Trust Score', small: 'Rated 0 to 100 from completed bookings only' },
]

export default function Statement() {
  const sectionRef = useRef(null)
  const words = STATEMENT.split(' ')

  useGSAP(() => {
    const media = gsap.matchMedia()

    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo('.statement__text .word',
        { opacity: 0.14 },
        {
          opacity: 1,
          stagger: 0.05,
          ease: 'none',
          scrollTrigger: { trigger: '.statement__text', start: 'top 78%', end: 'bottom 45%', scrub: true },
        })

      gsap.from('.pillar', {
        y: 32,
        opacity: 0,
        duration: 0.9,
        stagger: 0.08,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.pillars', start: 'top 85%' },
      })
    })
  }, { scope: sectionRef })

  return (
    <section className="statement" ref={sectionRef}>
      <div className="container">
        <p className="eyebrow eyebrow--dark">Why SubhaYatri</p>
        <p className="statement__text">
          {words.map((word, index) => (
            <span className="word" key={index}>{word} </span>
          ))}
        </p>

        <div className="pillars">
          {pillars.map((pillar) => (
            <div className="pillar" key={pillar.big}>
              <strong>{pillar.big}</strong>
              <span>{pillar.small}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
