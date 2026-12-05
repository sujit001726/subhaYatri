// Sidebar links for each role. Business modules appear only for approved services.
// Paths are relative to /dashboard.

import { hasService } from '../lib/auth.jsx'

const TRAVELLER_LINKS = [
  { to: '', label: 'Overview', icon: 'overview' },
  { to: 'trips', label: 'My Trips', icon: 'trips' },
  { to: 'itineraries', label: 'Itineraries', icon: 'itinerary' },
  { to: 'messages', label: 'Messages', icon: 'messages' },
  { to: 'live', label: 'Live Trek', icon: 'live' },
  { to: 'reviews', label: 'Reviews', icon: 'reviews' },
  { to: 'notifications', label: 'Notifications', icon: 'bell' },
]

const GUIDE_LINKS = [
  { to: '', label: 'Overview', icon: 'overview' },
  { to: 'licence', label: 'Licence Verification', icon: 'licence' },
  { to: 'treks', label: 'Assigned Treks', icon: 'trekking' },
  { to: 'checkins', label: 'Check-ins', icon: 'checkin' },
  { to: 'messages', label: 'Messages', icon: 'messages' },
  { to: 'profile', label: 'Profile', icon: 'profile' },
  { to: 'notifications', label: 'Notifications', icon: 'bell' },
]

const ADMIN_LINKS = [
  { to: '', label: 'Overview', icon: 'overview' },
  { to: 'approvals', label: 'Approvals', icon: 'approvals' },
  { to: 'users', label: 'Users', icon: 'users' },
  { to: 'payments', label: 'Payments', icon: 'payments' },
  { to: 'sos', label: 'SOS Alerts', icon: 'sos' },
  { to: 'notifications', label: 'Notifications', icon: 'bell' },
]

// Returns sections: [{ title, links: [{ to, label, icon }] }]
export function getNavigation(user) {
  if (!user) {
    return []
  }
  if (user.role === 'traveller') {
    return [{ title: 'Travel', links: TRAVELLER_LINKS }]
  }
  if (user.role === 'guide') {
    return [{ title: 'Guide', links: GUIDE_LINKS }]
  }
  if (user.role === 'admin') {
    return [{ title: 'Administration', links: ADMIN_LINKS }]
  }

  // Business: core links, then one link per approved service, then account links
  const moduleLinks = []
  if (hasService(user, 'trekking')) {
    moduleLinks.push({ to: 'trekking', label: 'Trekking', icon: 'trekking' })
  }
  if (hasService(user, 'tours')) {
    moduleLinks.push({ to: 'tours', label: 'Tours', icon: 'tours' })
  }
  if (hasService(user, 'hotel')) {
    moduleLinks.push({ to: 'hotel', label: 'Hotel', icon: 'hotel' })
  }

  const sections = [
    {
      title: 'Business',
      links: [
        { to: '', label: 'Overview', icon: 'overview' },
        { to: 'requests', label: 'Booking Requests', icon: 'requests' },
        { to: 'payouts', label: 'Payouts', icon: 'payouts' },
        { to: 'messages', label: 'Messages', icon: 'messages' },
      ],
    },
  ]
  if (moduleLinks.length > 0) {
    sections.push({ title: 'Modules', links: moduleLinks })
  }
  sections.push({
    title: 'Account',
    links: [
      { to: 'services', label: 'Services', icon: 'services' },
      { to: 'notifications', label: 'Notifications', icon: 'bell' },
      { to: 'settings', label: 'Settings', icon: 'settings' },
    ],
  })
  return sections
}

export function roleLabel(role) {
  if (role === 'business') {
    return 'Business'
  }
  if (role === 'guide') {
    return 'Guide'
  }
  if (role === 'admin') {
    return 'Administrator'
  }
  return 'Traveller'
}
