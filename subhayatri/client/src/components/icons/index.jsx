// Inline SVG icon set for Subhayatri. 1.8px stroke, currentColor, 24x24 grid.
// Usage: <Icon.Compass className="w-5 h-5" />
import React from "react";

const Base = ({ children, size = 24, className = "", ...rest }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    {...rest}
  >
    {children}
  </svg>
);

export const Compass = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" />
  </Base>
);
export const Sparkles = (p) => (
  <Base {...p}>
    <path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3z" />
    <path d="M18 14l.8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8L18 14z" />
  </Base>
);
export const MapTrip = (p) => (
  <Base {...p}>
    <path d="M9 4L3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4z" />
    <path d="M9 4v14M15 6v14" />
  </Base>
);
export const Camera = (p) => (
  <Base {...p}>
    <path d="M4 8h3l1.5-2h7L17 8h3a0 0 0 0 1 0 0v10H4V8z" />
    <circle cx="12" cy="13" r="3.2" />
  </Base>
);
export const User = (p) => (
  <Base {...p}>
    <circle cx="12" cy="8" r="3.6" />
    <path d="M5 20c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5" />
  </Base>
);
export const Mountain = (p) => (
  <Base {...p}>
    <path d="M3 19l6-11 4 7 2-3 6 7H3z" />
    <path d="M9 8l2.2 3.6" />
  </Base>
);
export const Check = (p) => (
  <Base {...p}>
    <path d="M20 6L9 17l-5-5" />
  </Base>
);
export const Shield = (p) => (
  <Base {...p}>
    <path d="M12 3l7 3v5c0 4.6-3 8-7 10-4-2-7-5.4-7-10V6l7-3z" />
    <path d="M9 12l2 2 4-4" />
  </Base>
);
export const Alert = (p) => (
  <Base {...p}>
    <path d="M12 4l9 16H3L12 4z" />
    <path d="M12 10v4M12 17.5v.5" />
  </Base>
);
export const Calendar = (p) => (
  <Base {...p}>
    <rect x="3.5" y="5" width="17" height="15" rx="2" />
    <path d="M3.5 9h17M8 3v4M16 3v4" />
  </Base>
);
export const Clock = (p) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Base>
);
export const ChevronRight = (p) => (
  <Base {...p}>
    <path d="M9 6l6 6-6 6" />
  </Base>
);
export const Logout = (p) => (
  <Base {...p}>
    <path d="M15 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3" />
    <path d="M10 16l-4-4 4-4M6 12h10" />
  </Base>
);
export const Location = (p) => (
  <Base {...p}>
    <path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z" />
    <circle cx="12" cy="10" r="2.5" />
  </Base>
);
export const Refresh = (p) => (
  <Base {...p}>
    <path d="M20 11a8 8 0 1 0-1.7 5" />
    <path d="M20 5v6h-6" />
  </Base>
);
export const Inbox = (p) => (
  <Base {...p}>
    <path d="M4 13l2-7h12l2 7v5H4v-5z" />
    <path d="M4 13h5a3 3 0 0 0 6 0h5" />
  </Base>
);

export default {
  Compass,
  Sparkles,
  MapTrip,
  Camera,
  User,
  Mountain,
  Check,
  Shield,
  Alert,
  Calendar,
  Clock,
  ChevronRight,
  Logout,
  Location,
  Refresh,
  Inbox,
};
