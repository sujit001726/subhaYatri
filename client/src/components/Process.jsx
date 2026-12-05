// "How it works" as stacking cards.
// Each card sticks near the top and the next card slides over it,
// while the card underneath shrinks slightly (and darkens on wide screens).

import { useRef } from 'react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { steps } from '../data.js'

export default function Process() {
  const sectionRef = useRef(null)

  useGSAP(() => {
    const media = gsap.matchMedia()

    // Wide screens: the covered card shrinks and darkens over a long scroll
    media.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
      const cards = gsap.utils.toArray('.scard')

      // The last card has nothing covering it, so skip it
      for (let i = 0; i < cards.length - 1; i++) {
        const card = cards[i]
        const nextCard = cards[i + 1]
        const scrollSettings = { trigger: nextCard, start: 'top bottom', end: 'top 20%', scrub: true }

        gsap.to(card, { scale: 0.92, ease: 'none', scrollTrigger: scrollSettings })
        gsap.to(card.querySelector('.scard__dim'), { opacity: 0.5, ease: 'none', scrollTrigger: scrollSettings })
      }
    })

    // Phones: a pinned deck. All cards sit in the same place; each new card rises from below
    // and fully covers the last one, whose content fades while it steps back behind the deck.
    media.add('(max-width: 899px) and (prefers-reduced-motion: no-preference)', () => {
      const cards = gsap.utils.toArray('.scard')
      const STEP_BACK_Y = -8
      const STEP_BACK_SCALE = 0.05
      // Share of the screen height scrolled to bring in each new card
      const SCROLL_PER_CARD = 0.45

      // Every card except the first waits fully below the screen
      for (let i = 1; i < cards.length; i++) {
        gsap.set(cards[i], { y: window.innerHeight })
      }

      // The heading and the deck are pinned together so the title stays visible
      const pinnedArea = sectionRef.current.querySelector('.container')

      const deck = gsap.timeline({
        scrollTrigger: {
          trigger: pinnedArea,
          start: 'top top',
          end: () => '+=' + (cards.length - 1) * window.innerHeight * SCROLL_PER_CARD,
          pin: true,
          scrub: 0.6,
          invalidateOnRefresh: true,
        },
      })

      for (let i = 1; i < cards.length; i++) {
        const position = i - 1
        deck.to(cards[i], { y: 0, ease: 'none' }, position)
        deck.to(cards[i - 1].children, { opacity: 0, ease: 'none' }, position)

        // Every card already in the deck steps back one more level
        for (let j = 0; j < i; j++) {
          const depth = i - j
          deck.to(cards[j], { y: depth * STEP_BACK_Y, scale: 1 - depth * STEP_BACK_SCALE, ease: 'none' }, position)
        }
      }
    })
  }, { scope: sectionRef })

  return (
    <section className="process" id="how" ref={sectionRef}>
      <div className="container">
        <header className="section-head">
          <p className="eyebrow eyebrow--dark">How It Works</p>
          <h2 className="h2">Four Steps From Planning to the Trailhead</h2>
        </header>

        <div className="stack">
          {steps.map((step, index) => {
            const stepNumber = String(index + 1).padStart(2, '0')
            return (
              <article className={`scard scard--${step.tone}`} key={step.title} style={{ '--index': index }}>
                <div className="scard__text">
                  <span className="scard__num">Step {stepNumber}</span>
                  <h3 className="scard__title">{step.title}</h3>
                  <p className="scard__body">{step.text}</p>
                  <ul className="chips">
                    {step.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                </div>
                <div className="scard__media">
                  <img src={step.image} alt="" loading="lazy" />
                </div>
                <div className="scard__dim" />
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
