// Dashboard frame: dark collapsible sidebar, light top bar with page search,
// notifications bell and account menu. On phones the sidebar becomes a slide-in drawer.

import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import Icon from './Icon.jsx'
import { useAuth } from '../../lib/auth.jsx'
import { api } from '../../lib/api.js'
import { getNavigation, roleLabel } from '../navigation.js'
import { field, formatDateTime, listFrom } from '../lib.js'
import { useToast } from './ui.jsx'

const COLLAPSED_KEY = 'sy_dash_collapsed'
const NOTIFICATION_POLL_MS = 60000

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1'
  } catch {
    return false
  }
}

function initials(name) {
  if (!name) {
    return 'SY'
  }
  const parts = name.trim().split(/\s+/)
  let result = parts[0].charAt(0)
  if (parts.length > 1) {
    result += parts[parts.length - 1].charAt(0)
  }
  return result.toUpperCase()
}

// ---------- Sidebar ----------
function Sidebar({ sections, isCollapsed, onToggle, onNavigate, user }) {
  return (
    <aside className={isCollapsed ? 'dside is-collapsed' : 'dside'}>
      <div className="dside__top">
        <Link to="/" className="dside__logo" aria-label="SubhaYatri home">
          <span className="dside__mark">S</span>
          <span className="dside__word">
            Subha<span>Yatri</span>
          </span>
        </Link>
        {onToggle && (
          <button
            type="button"
            className="dside__toggle"
            onClick={onToggle}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <Icon name={isCollapsed ? 'expand' : 'collapse'} size={18} />
          </button>
        )}
      </div>

      <nav className="dside__nav" aria-label="Dashboard">
        {sections.map((section) => (
          <div key={section.title} className="dside__section">
            <p className="dside__heading">{section.title}</p>
            {section.links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to === '' ? '/dashboard' : '/dashboard/' + link.to}
                end={link.to === ''}
                className={({ isActive }) => (isActive ? 'dside__link is-active' : 'dside__link')}
                onClick={onNavigate}
                title={isCollapsed ? link.label : undefined}
              >
                <Icon name={link.icon} />
                <span className="dside__label">{link.label}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="dside__foot">
        <span className="dside__avatar">{initials(user.fullName)}</span>
        <div className="dside__who">
          <p className="dside__name">{user.fullName}</p>
          <p className="dside__role">{roleLabel(user.role)}</p>
        </div>
      </div>
    </aside>
  )
}

// ---------- Page search (jumps to a dashboard page) ----------
function PageSearch({ sections }) {
  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const navigate = useNavigate()

  const matches = []
  const cleanQuery = query.trim().toLowerCase()
  if (cleanQuery) {
    for (const section of sections) {
      for (const link of section.links) {
        if (link.label.toLowerCase().includes(cleanQuery)) {
          matches.push(link)
        }
      }
    }
  }

  function goTo(link) {
    setQuery('')
    setIsOpen(false)
    navigate(link.to === '' ? '/dashboard' : '/dashboard/' + link.to)
  }

  function onSubmit(event) {
    event.preventDefault()
    if (matches.length > 0) {
      goTo(matches[0])
    }
  }

  return (
    <form className="dsearch" onSubmit={onSubmit} role="search">
      <Icon name="search" size={18} />
      <input
        type="search"
        value={query}
        placeholder="Search pages"
        aria-label="Search dashboard pages"
        onChange={(event) => {
          setQuery(event.target.value)
          setIsOpen(true)
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={() => setTimeout(() => setIsOpen(false), 150)}
      />
      {isOpen && cleanQuery && (
        <div className="dpop dsearch__results">
          {matches.length === 0 && <p className="dpop__empty">No matching pages</p>}
          {matches.map((link) => (
            <button key={link.to} type="button" className="dpop__item" onMouseDown={() => goTo(link)}>
              <Icon name={link.icon} size={18} />
              {link.label}
            </button>
          ))}
        </div>
      )}
    </form>
  )
}

// ---------- Notifications bell ----------
function NotificationBell() {
  const [notifications, setNotifications] = useState([])
  const [isOpen, setIsOpen] = useState(false)
  const wrapRef = useRef(null)
  const location = useLocation()

  async function load() {
    try {
      const data = await api('/notifications')
      setNotifications(listFrom(data, 'notifications'))
    } catch {
      setNotifications([])
    }
  }

  useEffect(() => {
    load()
    const timer = setInterval(load, NOTIFICATION_POLL_MS)
    return () => clearInterval(timer)
  }, [location.pathname])

  useEffect(() => {
    function onClick(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  let unreadCount = 0
  for (const item of notifications) {
    if (!field(item, 'readAt')) {
      unreadCount += 1
    }
  }

  async function markRead(item) {
    try {
      await api('/notifications/' + item.id + '/read', { method: 'PATCH' })
      load()
    } catch {
      // A failed mark-as-read is harmless; the item stays unread
    }
  }

  return (
    <div className="dbell" ref={wrapRef}>
      <button
        type="button"
        className="dicon-btn"
        onClick={() => setIsOpen(!isOpen)}
        aria-label={'Notifications, ' + unreadCount + ' unread'}
        aria-expanded={isOpen}
      >
        <Icon name="bell" />
        {unreadCount > 0 && <span className="dbell__count">{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>
      {isOpen && (
        <div className="dpop dbell__panel">
          <div className="dpop__head">
            <p className="dpop__title">Notifications</p>
            <span className="dpop__meta">{unreadCount} unread</span>
          </div>
          {notifications.length === 0 && <p className="dpop__empty">You are all caught up.</p>}
          {notifications.slice(0, 6).map((item) => {
            const isUnread = !field(item, 'readAt')
            return (
              <button
                key={item.id}
                type="button"
                className={isUnread ? 'dnote is-unread' : 'dnote'}
                onClick={() => markRead(item)}
              >
                <span className="dnote__dot" />
                <span className="dnote__text">
                  <span className="dnote__title">{item.title}</span>
                  {item.body && <span className="dnote__body">{item.body}</span>}
                  <span className="dnote__time">{formatDateTime(field(item, 'createdAt'))}</span>
                </span>
              </button>
            )
          })}
          <Link to="/dashboard/notifications" className="dpop__footer" onClick={() => setIsOpen(false)}>
            View All Notifications
          </Link>
        </div>
      )}
    </div>
  )
}

// ---------- Account menu ----------
function AccountMenu({ user }) {
  const [isOpen, setIsOpen] = useState(false)
  const wrapRef = useRef(null)
  const { logout } = useAuth()
  const navigate = useNavigate()
  const showToast = useToast()

  useEffect(() => {
    function onClick(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  async function signOut() {
    try {
      await logout()
      navigate('/login')
    } catch {
      showToast('Unable to sign out. Please try again.', 'danger')
    }
  }

  return (
    <div className="daccount" ref={wrapRef}>
      <button
        type="button"
        className="daccount__btn"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-label="Account menu"
      >
        <span className="dside__avatar dside__avatar--light">{initials(user.fullName)}</span>
        <span className="daccount__name">{user.fullName}</span>
        <Icon name="chevronDown" size={16} />
      </button>
      {isOpen && (
        <div className="dpop daccount__panel">
          <div className="dpop__head dpop__head--stack">
            <p className="dpop__title">{user.fullName}</p>
            <span className="dpop__meta">{user.email}</span>
          </div>
          <Link to="/" className="dpop__item" onClick={() => setIsOpen(false)}>
            <Icon name="globe" size={18} />
            Back To Website
          </Link>
          <button type="button" className="dpop__item" onClick={signOut}>
            <Icon name="logout" size={18} />
            Sign Out
          </button>
        </div>
      )}
    </div>
  )
}

// ---------- Shell ----------
export default function Shell({ user, children }) {
  const [isCollapsed, setIsCollapsed] = useState(readCollapsed)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const location = useLocation()
  const sections = getNavigation(user)

  useEffect(() => {
    setIsDrawerOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (isDrawerOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
  }, [isDrawerOpen])

  function toggleCollapsed() {
    const next = !isCollapsed
    setIsCollapsed(next)
    try {
      localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0')
    } catch {
      // Storage can be blocked; the sidebar still works for this visit
    }
  }

  let shellClass = 'dshell'
  if (isCollapsed) {
    shellClass += ' is-collapsed'
  }

  return (
    <div className={shellClass}>
      <div className="dshell__side">
        <Sidebar sections={sections} isCollapsed={isCollapsed} onToggle={toggleCollapsed} user={user} />
      </div>

      <div className={isDrawerOpen ? 'ddrawer is-open' : 'ddrawer'} aria-hidden={!isDrawerOpen}>
        <div className="ddrawer__backdrop" onClick={() => setIsDrawerOpen(false)} />
        <div className="ddrawer__panel">
          <button
            type="button"
            className="ddrawer__close"
            onClick={() => setIsDrawerOpen(false)}
            aria-label="Close menu"
          >
            <Icon name="close" size={18} />
          </button>
          <Sidebar sections={sections} isCollapsed={false} user={user} onNavigate={() => setIsDrawerOpen(false)} />
        </div>
      </div>

      <div className="dshell__main">
        <header className="dtop">
          <button
            type="button"
            className="dicon-btn dtop__burger"
            onClick={() => setIsDrawerOpen(true)}
            aria-label="Open menu"
          >
            <Icon name="menu" />
          </button>
          <Link to="/dashboard" className="dtop__logo">
            Subha<span>Yatri</span>
          </Link>
          <PageSearch sections={sections} />
          <div className="dtop__right">
            <NotificationBell />
            <AccountMenu user={user} />
          </div>
        </header>
        <main className="dcontent" key={location.pathname}>
          {children}
        </main>
      </div>
    </div>
  )
}
