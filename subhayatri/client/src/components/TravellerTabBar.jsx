// Mobile bottom tab bar for travellers (STEP 4.5). Shown below 768px; the
// desktop navbar stays for larger screens. Active tab in pine; respects the
// bottom safe-area inset.
import React from "react";
import { NavLink } from "react-router-dom";
import Icon from "./icons";

const TABS = [
  { to: "/explore", label: "Explore", icon: Icon.Compass },
  { to: "/plan", label: "Plan", icon: Icon.Sparkles },
  { to: "/dashboard", label: "Trips", icon: Icon.MapTrip },
  { to: "/scan", label: "Scan", icon: Icon.Camera },
  { to: "/dashboard?tab=profile", label: "Profile", icon: Icon.User },
];

export default function TravellerTabBar() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-100 bg-white md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="Primary"
    >
      <div className="mx-auto flex max-w-xl">
        {TABS.map((t) => {
          const TabIcon = t.icon;
          return (
            <NavLink
              key={t.label}
              to={t.to}
              className="flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-marigold focus-visible:ring-inset"
              style={({ isActive }) => ({ color: isActive ? "#1D7447" : "#6B7280" })}
            >
              <TabIcon className="h-5 w-5" />
              <span className="text-[11px] font-medium">{t.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
