// Curated holiday packages from registered agencies, shown as a slider.
// The active package is a full-size card with its details; the next ones peek in smaller.
// Arrow buttons, clicking a card, or swiping on touch screens moves the slider.

import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { packages } from '../data.js'
import SplashButton from './SplashButton.jsx'

const SWIPE_DISTANCE = 50

function formatNumber(number) {
  if (number < 10) {
    return '0' + number
  }
  return String(number)
}

function PackageSlide({ item, isActive, onSelect, onView }) {
  return (
    <article className={isActive ? 'slide is-active' : 'slide'} onClick={onSelect}>
      <img className="slide__img" src={item.image} alt={item.name} loading="lazy" />

      <div className="slide__top">
        <span className="pill">{item.type}</span>
        <span className="pill pill--light">{item.duration}</span>
      </div>

      <div className="slide__body">
        <div className="slide__main">
          <p className="slide__route">{item.route}</p>
          <h3 className="slide__name">{item.name}</h3>
          <p className="slide__agency"><span aria-hidden="true">✓</span> {item.agency}</p>
        </div>

        <div className="slide__details">
          <ul className="slide__includes">
            {item.includes.map((line) => <li key={line}>{line}</li>)}
          </ul>
          <div className="slide__buy">
            <p className="slide__price"><small>From</small> Rs {item.price} <small>/ person</small></p>
            <SplashButton type="button" tabIndex={isActive ? 0 : -1} onClick={onView}>View Package</SplashButton>
          </div>
        </div>
      </div>
    </article>
  )
}

export default function Packages() {
  const sectionRef = useRef(null)
  const sliderRef = useRef(null)
  const trackRef = useRef(null)
  const touchStartX = useRef(0)
  const navigate = useNavigate()
  const [activeIndex, setActiveIndex] = useState(0)
  const [trackOffset, setTrackOffset] = useState(0)
  const lastIndex = packages.length - 1

  // Move the track so the active card sits on the left,
  // but stop once the end of the row reaches the right edge (no empty space).
  useEffect(() => {
    function updateOffset() {
      const track = trackRef.current
      const activeCard = track.children[activeIndex]
      const largestOffset = track.scrollWidth - sliderRef.current.clientWidth
      let offset = activeCard.offsetLeft
      if (offset > largestOffset) {
        offset = largestOffset
      }
      if (offset < 0) {
        offset = 0
      }
      setTrackOffset(offset)
    }

    updateOffset()
    window.addEventListener('resize', updateOffset)
    return () => window.removeEventListener('resize', updateOffset)
  }, [activeIndex])

  useGSAP(() => {
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      // The wrapper is animated (not the slides) so the slides keep their own CSS scale
      gsap.from('.slider', {
        x: 200,
        opacity: 0,
        duration: 1.4,
        ease: 'expo.out',
        scrollTrigger: { trigger: '.slider', start: 'top 80%' },
      })
    })
  }, { scope: sectionRef })

  function showPrevious() {
    if (activeIndex > 0) {
      setActiveIndex(activeIndex - 1)
    }
  }

  function showNext() {
    if (activeIndex < lastIndex) {
      setActiveIndex(activeIndex + 1)
    }
  }

  function handleTouchStart(event) {
    touchStartX.current = event.touches[0].clientX
  }

  function handleTouchEnd(event) {
    const distance = event.changedTouches[0].clientX - touchStartX.current
    if (distance < -SWIPE_DISTANCE) {
      showNext()
    } else if (distance > SWIPE_DISTANCE) {
      showPrevious()
    }
  }

  const progress = (activeIndex + 1) / packages.length

  return (
    <section className="packages" id="packages" ref={sectionRef}>
      <div className="container">
        <header className="section-head section-head--split">
          <div>
            <p className="eyebrow eyebrow--dark">Tour Packages</p>
            <h2 className="h2">Curated Holiday Packages Across Nepal</h2>
          </div>
          <p className="muted-dark">
            Pilgrimages, wildlife safaris, lakeside breaks and heritage tours from registered
            agencies. Transport, stays and entry fees are confirmed before you pay.
          </p>
        </header>

        <div className="slider" ref={sliderRef} onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
          <div className="slider__track" ref={trackRef} style={{ transform: 'translateX(' + -trackOffset + 'px)' }}>
            {packages.map((item, index) => (
              <PackageSlide
                key={item.name}
                item={item}
                isActive={index === activeIndex}
                onSelect={() => setActiveIndex(index)}
                onView={() => navigate('/packages?q=' + encodeURIComponent(item.name))}
              />
            ))}
            <Link to="/packages" className="slide-end">
              <span className="slide-end__label">Explore All Packages</span>
              <strong className="slide-end__count">60+</strong>
              <p className="slide-end__text">Pilgrimage, wildlife, leisure and heritage tours from registered agencies.</p>
              <i className="slide-end__arrow" aria-hidden="true">→</i>
            </Link>
          </div>
        </div>

        <div className="slider__controls">
          <p className="slider__count">
            <strong>{formatNumber(activeIndex + 1)}</strong> / {formatNumber(packages.length)}
          </p>
          <div className="slider__bar"><i style={{ transform: 'scaleX(' + progress + ')' }} /></div>
          <div className="slider__arrows">
            <button type="button" onClick={showPrevious} disabled={activeIndex === 0} aria-label="Previous package">←</button>
            <button type="button" onClick={showNext} disabled={activeIndex === lastIndex} aria-label="Next package">→</button>
          </div>
        </div>
      </div>
    </section>
  )
}
