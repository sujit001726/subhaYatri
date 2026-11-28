// Guide dashboard (STEP 3). Mobile-first with a bottom tab bar.
// Tabs: Today, Upcoming treks, Past treks, Alerts, Profile.
// A SUSPENDED guide sees a banner and cannot act on new treks.
import React, { useEffect, useState, useCallback } from "react";
import api from "../lib/api";
import Icon from "../components/icons";
import { Skeleton, EmptyState, ErrorState } from "../components/states";

const PINE = "#1D7447";

const TABS = [
  { key: "today", label: "Today", icon: Icon.Clock },
  { key: "upcoming", label: "Upcoming", icon: Icon.Calendar },
  { key: "past", label: "Past", icon: Icon.MapTrip },
  { key: "alerts", label: "Alerts", icon: Icon.Alert },
  { key: "profile", label: "Profile", icon: Icon.User },
];

const isSameDay = (a, b) =>
  new Date(a).toDateString() === new Date(b).toDateString();

function TrekCard({ booking, onStart, onComplete, busy, suspended }) {
  const start = booking.startDate ? new Date(booking.startDate) : null;
  const canStart = booking.tripStatus === "pending" && !suspended;
  const canComplete = booking.tripStatus === "active";
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-ink">
            {booking.listing?.title || booking.guestName || "Trek"}
          </p>
          <p className="mt-0.5 text-xs text-gray-500">
            {booking.listing?.location || booking.companyName}
          </p>
        </div>
        <span
          className="rounded-full px-2.5 py-1 text-[11px] font-semibold"
          style={{
            background:
              booking.tripStatus === "completed"
                ? "#E6F2EC"
                : booking.tripStatus === "active"
                  ? "#FDF3D6"
                  : "#EEF2F5",
            color:
              booking.tripStatus === "completed"
                ? PINE
                : booking.tripStatus === "active"
                  ? "#8A6A1F"
                  : "#0F1E2E",
          }}
        >
          {booking.tripStatus}
        </span>
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs text-gray-500 tabular-nums">
        <Icon.Calendar className="h-4 w-4" />
        {start
          ? start.toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : "Date TBC"}
        <span className="mx-1">·</span>
        <Icon.User className="h-4 w-4" />
        {booking.traveller?.fullName || booking.guestName || "Traveller"}
      </div>
      {(canStart || canComplete) && (
        <div className="mt-4 flex gap-2">
          {canStart && (
            <button
              disabled={busy}
              onClick={() => onStart(booking.id)}
              className="min-h-[44px] flex-1 rounded-xl font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-marigold focus-visible:ring-offset-2 disabled:opacity-60"
              style={{ background: PINE }}
            >
              Start trek
            </button>
          )}
          {canComplete && (
            <button
              disabled={busy}
              onClick={() => onComplete(booking.id)}
              className="min-h-[44px] flex-1 rounded-xl border-2 font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-marigold focus-visible:ring-offset-2 disabled:opacity-60"
              style={{ borderColor: PINE, color: PINE }}
            >
              Complete trek
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function GuideDashboard({ user, onLogout }) {
  const [tab, setTab] = useState("today");
  const [state, setState] = useState("loading"); // loading | ready | error
  const [me, setMe] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    setState("loading");
    Promise.all([
      api.get("/guide/me"),
      api.get("/guide/bookings"),
      api.get("/guide/alerts"),
    ])
      .then(([meRes, bRes, aRes]) => {
        setMe(meRes.data);
        setBookings(bRes.data || []);
        setAlerts(aRes.data || []);
        setState("ready");
      })
      .catch(() => setState("error"));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const suspended = me?.licence?.suspended;

  const changeStatus = async (id, action) => {
    setBusyId(id);
    try {
      await api.put(`/guide/bookings/${id}/status`, { action });
      await load();
    } catch {
      setBusyId(null);
    }
    setBusyId(null);
  };

  const now = new Date();
  const today = bookings.filter(
    (b) =>
      b.tripStatus === "active" ||
      (b.startDate && isSameDay(b.startDate, now)),
  );
  const upcoming = bookings.filter(
    (b) =>
      b.tripStatus === "pending" &&
      b.startDate &&
      new Date(b.startDate) > now &&
      !isSameDay(b.startDate, now),
  );
  const past = bookings.filter((b) => b.tripStatus === "completed");

  const renderList = (list, emptyTitle, emptyMsg) => {
    if (state === "loading") return <Skeleton rows={3} />;
    if (state === "error") return <ErrorState onRetry={load} />;
    if (!list.length)
      return <EmptyState title={emptyTitle} message={emptyMsg} />;
    return (
      <div className="space-y-3">
        {list.map((b) => (
          <TrekCard
            key={b.id}
            booking={b}
            busy={busyId === b.id}
            suspended={suspended}
            onStart={(id) => changeStatus(id, "start")}
            onComplete={(id) => changeStatus(id, "complete")}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-mist font-sans text-ink">
      {/* Header */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <Icon.Mountain className="h-6 w-6 text-pine" />
          <div>
            <p className="text-sm font-bold leading-none">Subhayatri</p>
            <p className="text-[11px] text-gray-500">Guide</p>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-gray-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-marigold focus-visible:ring-offset-2"
        >
          <Icon.Logout className="h-5 w-5" /> Logout
        </button>
      </header>

      {suspended && (
        <div className="border-b border-rhododendron/20 bg-rhododendron/10 px-4 py-3 text-sm text-rhododendron">
          <strong>Account suspended.</strong> Your licence needs attention
          {me?.licence?.expired ? " (it has expired)" : ""}. You can view your
          treks but cannot be assigned new ones until an admin reinstates you.
        </div>
      )}

      {/* Content */}
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-5 pb-28">
        {tab === "today" && (
          <>
            <h1 className="mb-4 text-xl font-bold">Today</h1>
            {renderList(
              today,
              "No treks today",
              "You have no active treks for today.",
            )}
          </>
        )}
        {tab === "upcoming" && (
          <>
            <h1 className="mb-4 text-xl font-bold">Upcoming treks</h1>
            {renderList(
              upcoming,
              "No upcoming treks",
              "Assigned treks will appear here.",
            )}
          </>
        )}
        {tab === "past" && (
          <>
            <h1 className="mb-4 text-xl font-bold">Past treks</h1>
            {renderList(
              past,
              "No past treks yet",
              "Completed treks will be listed here.",
            )}
          </>
        )}
        {tab === "alerts" && (
          <>
            <h1 className="mb-4 text-xl font-bold">Alerts</h1>
            {state === "loading" ? (
              <Skeleton rows={2} />
            ) : state === "error" ? (
              <ErrorState onRetry={load} />
            ) : alerts.length === 0 ? (
              <EmptyState
                title="No active alerts"
                message="SOS signals and missed check-ins on your treks show here."
              />
            ) : (
              <div className="space-y-3">
                {alerts.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-2xl border border-rhododendron/30 bg-white p-4"
                  >
                    <p className="font-semibold text-rhododendron">
                      {a.message || "SOS signal"}
                    </p>
                    <p className="mt-1 text-xs text-gray-500 tabular-nums">
                      {new Date(a.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
        {tab === "profile" && (
          <>
            <h1 className="mb-4 text-xl font-bold">Profile</h1>
            {state === "loading" ? (
              <Skeleton rows={2} />
            ) : me ? (
              <div className="space-y-3">
                <div className="rounded-2xl border border-gray-100 bg-white p-5">
                  <p className="text-lg font-bold">{me.fullName}</p>
                  <p className="text-sm text-gray-500">{me.email}</p>
                  <p className="mt-1 text-sm text-gray-500">
                    {me.companyName} · {me.experienceYears} yrs experience
                  </p>
                </div>
                <div className="rounded-2xl border border-gray-100 bg-white p-5">
                  <p className="mb-2 text-sm font-semibold">Licence status</p>
                  <div className="flex items-center gap-2">
                    <span
                      className="rounded-full px-2.5 py-1 text-[11px] font-semibold"
                      style={{
                        background:
                          me.licence?.verificationStatus === "APPROVED"
                            ? "#E6F2EC"
                            : me.licence?.suspended
                              ? "#FBE3E3"
                              : "#EEF2F5",
                        color:
                          me.licence?.verificationStatus === "APPROVED"
                            ? PINE
                            : me.licence?.suspended
                              ? "#D23A3A"
                              : "#0F1E2E",
                      }}
                    >
                      {me.licence?.verificationStatus}
                    </span>
                    {me.licence?.certificateExpiry && (
                      <span className="text-xs text-gray-500 tabular-nums">
                        Expires{" "}
                        {new Date(
                          me.licence.certificateExpiry,
                        ).toLocaleDateString("en-GB")}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={onLogout}
                  className="min-h-[44px] w-full rounded-xl border-2 font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-marigold focus-visible:ring-offset-2"
                  style={{ borderColor: PINE, color: PINE }}
                >
                  Logout
                </button>
              </div>
            ) : (
              <ErrorState onRetry={load} />
            )}
          </>
        )}
      </main>

      {/* Bottom tab bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-20 border-t border-gray-100 bg-white"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="mx-auto flex max-w-2xl">
          {TABS.map((t) => {
            const TabIcon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className="flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-marigold focus-visible:ring-inset"
                style={{ color: active ? PINE : "#6B7280" }}
                aria-current={active ? "page" : undefined}
              >
                <TabIcon className="h-5 w-5" />
                <span className="text-[11px] font-medium">{t.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
