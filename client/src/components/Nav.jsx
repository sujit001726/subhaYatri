// Top navigation.
// Desktop: links in the bar. Phones: a burger button opens a full-screen menu
// that holds the links, Sign In and Plan a Trip.

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'

const LINKS = [
  { label: 'Treks', href: '/treks' },
  { label: 'Packages', href: '/packages' },
  { label: 'Hotels', href: '/hotels' },
  { label: 'Plan a Trek', href: '/plan' },
]

export default function Nav() {
  const [solid, setSolid] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const { user } = useAuth()

  // Signed-in users see their dashboard instead of Sign In
  let accountLink = { label: 'Sign In', href: '/login' }
  if (user) {
    accountLink = { label: 'Dashboard', href: '/dashboard' }
  }

  useEffect(() => {
    let lastY = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      setSolid(y > 40)
      // hide while scrolling down, show again on the way up
      setHidden(y > lastY && y > window.innerHeight * 0.6)
      lastY = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // While the menu is open: stop the page scrolling and let Escape close it
  useEffect(() => {
    if (!isMenuOpen) {
      return
    }

    document.documentElement.style.overflow = 'hidden'
    function handleEscape(event) {
      if (event.key === 'Escape') {
        setIsMenuOpen(false)
      }
    }
    document.addEventListener('keydown', handleEscape)

    return () => {
      document.documentElement.style.overflow = ''
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isMenuOpen])

  function closeMenu() {
    setIsMenuOpen(false)
  }

  let navClass = 'nav'
  if (solid) {
    navClass = navClass + ' is-solid'
  }
  if (hidden && !isMenuOpen) {
    navClass = navClass + ' is-hidden'
  }
  if (isMenuOpen) {
    navClass = navClass + ' is-menu-open'
  }

  let menuTabIndex = -1
  if (isMenuOpen) {
    menuTabIndex = 0
  }

  // The menu sits outside <header>: the header's blur would otherwise trap the fixed menu inside it
  return (
    <>
    <header className={navClass}>
      <div className="container nav__inner">
        <Link to="/" className="nav__logo">Subha<span>Yatri</span></Link>

        <nav className="nav__links" aria-label="Main">
          {LINKS.map((link) => <Link key={link.href} to={link.href}>{link.label}</Link>)}
        </nav>

        <div className="nav__actions">
          <Link to={accountLink.href} className="nav__signin">{accountLink.label}</Link>
          <Link to="/plan" className="btn btn--accent btn--sm nav__cta">Plan a Trip</Link>
          <button
            type="button"
            className="burger"
            aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={isMenuOpen}
            aria-controls="mobile-menu"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            <span />
            <span />
          </button>
        </div>
      </div>
    </header>

      <div id="mobile-menu" className={isMenuOpen ? 'menu is-open' : 'menu'} aria-hidden={!isMenuOpen}>
        <nav className="menu__links" aria-label="Mobile">
          {LINKS.map((link, index) => (
            <Link key={link.href} to={link.href} onClick={closeMenu} style={{ '--i': index }} tabIndex={menuTabIndex}>
              {link.label}
              <i aria-hidden="true">→</i>
            </Link>
          ))}
        </nav>
        <div className="menu__actions">
          <Link to="/plan" className="btn btn--accent" onClick={closeMenu} tabIndex={menuTabIndex}>Plan a Trip</Link>
          <Link to={accountLink.href} className="btn menu__signin" onClick={closeMenu} tabIndex={menuTabIndex}>{accountLink.label}</Link>
        </div>
        <p className="menu__note">Licensed guides · Protected payments · Live trail safety</p>
      </div>
    </>
  )
}
