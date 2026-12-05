// Thin-stroke line icons used across the dashboard.
// Each icon is a list of SVG path strings drawn on a 24px grid.

const ICON_PATHS = {
  overview: ['M4 13h6V4H4z', 'M14 20h6v-9h-6z', 'M14 4h6v4h-6z', 'M4 20h6v-3H4z'],
  trips: ['M3 20l6-11 4 6 3-4 5 9z', 'M15 6a2 2 0 1 0 0-.01'],
  itinerary: ['M8 4h11v16H8z', 'M5 7v13', 'M11 9h5', 'M11 13h5', 'M11 17h3'],
  messages: ['M4 5h16v11H9l-5 4z', 'M8 9h8', 'M8 12h5'],
  live: ['M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z', 'M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'],
  reviews: ['M12 4l2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z'],
  bell: ['M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z', 'M10 20.5a2 2 0 0 0 4 0'],
  requests: ['M5 4h14v16H5z', 'M9 9l2 2 4-4', 'M9 15h6'],
  trekking: ['M3 20l7-13 4 7 2-3 5 9z'],
  tours: ['M4 7h16v12H4z', 'M9 7V5h6v2', 'M4 12h16'],
  hotel: ['M4 20V6l8-2v16', 'M12 9h8v11', 'M7 9h2', 'M7 13h2', 'M15 13h2', 'M2 20h20'],
  payouts: ['M3 7h18v11H3z', 'M3 11h18', 'M7 15h3'],
  services: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M16.5 13v7', 'M13 16.5h7'],
  settings: ['M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z'],
  licence: ['M3 6h18v12H3z', 'M8 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', 'M5 16c.6-1.6 1.7-2.4 3-2.4s2.4.8 3 2.4', 'M14 10h4', 'M14 14h3'],
  checkin: ['M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z', 'M9 10l2 2 4-4'],
  profile: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21c1.2-4 4.3-6 8-6s6.8 2 8 6'],
  approvals: ['M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z', 'M9 12l2 2 4-4'],
  users: ['M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', 'M3 20c.8-3.5 3.2-5.5 6-5.5s5.2 2 6 5.5', 'M16 4.5a3.5 3.5 0 0 1 0 6.5', 'M18 14.8c1.5.7 2.6 2.4 3 5.2'],
  payments: ['M3 6h18v12H3z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M6 9v.01', 'M18 15v.01'],
  sos: ['M12 3l10 18H2z', 'M12 10v5', 'M12 18v.01'],
  search: ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M20 20l-4-4'],
  menu: ['M4 7h16', 'M4 12h16', 'M4 17h16'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  collapse: ['M4 4h16v16H4z', 'M9 4v16', 'M15 10l-2 2 2 2'],
  expand: ['M4 4h16v16H4z', 'M9 4v16', 'M13 10l2 2-2 2'],
  plus: ['M12 5v14', 'M5 12h14'],
  check: ['M5 12l5 5 9-10'],
  chevronDown: ['M6 9l6 6 6-6'],
  chevronRight: ['M9 6l6 6-6 6'],
  logout: ['M10 4H5v16h5', 'M14 8l4 4-4 4', 'M18 12H9'],
  share: ['M7 12a2.5 2.5 0 1 0 0-.01', 'M17 6a2.5 2.5 0 1 0 0-.01', 'M17 18a2.5 2.5 0 1 0 0-.01', 'M9.2 11l5.6-3.5', 'M9.2 13l5.6 3.5'],
  upload: ['M12 16V4', 'M7 9l5-5 5 5', 'M4 16v4h16v-4'],
  send: ['M4 12l16-8-6 16-2.5-6.5z'],
  globe: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M3 12h18', 'M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9s1.2-6.4 3.7-9z'],
  edit: ['M4 20h4L19 9l-4-4L4 16z', 'M13.5 6.5l4 4'],
  trash: ['M5 7h14', 'M10 7V4h4v3', 'M7 7l1 13h8l1-13'],
  wifiOff: ['M3 3l18 18', 'M8.5 16.5a5 5 0 0 1 7 0', 'M5 12.5a10 10 0 0 1 5-2.6', 'M14.5 10a10 10 0 0 1 4.5 2.5', 'M12 20v.01'],
  calendar: ['M4 6h16v14H4z', 'M4 10h16', 'M8 3v4', 'M16 3v4'],
  wallet: ['M4 7h15v13H4z', 'M4 7l11-3v3', 'M15 13.5h1'],
}

export default function Icon({ name, size = 20 }) {
  const paths = ICON_PATHS[name] || ICON_PATHS.overview
  return (
    <svg
      className="dicon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths.map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  )
}
