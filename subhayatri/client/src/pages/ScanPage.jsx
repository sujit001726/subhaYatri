// PeakScan intro + log a sighting (STEP 13).
// Note: on-device camera peak-identification is a future enhancement; this page
// lets a traveller record peaks they have seen and shows them on their profile.
import React, { useEffect, useState } from "react";
import api from "../lib/api";
import SEO from "../components/SEO";
import Icon from "../components/icons";
import { EmptyState, Skeleton, ErrorState } from "../components/states";

export default function ScanPage({ isAuthenticated }) {
  const [state, setState] = useState("loading");
  const [sightings, setSightings] = useState([]);
  const [form, setForm] = useState({ peakName: "", heightM: "", seenFrom: "" });
  const [saving, setSaving] = useState(false);

  const load = () => {
    if (!isAuthenticated) {
      setState("ready");
      return;
    }
    setState("loading");
    api
      .get("/peakscan/sightings")
      .then((r) => {
        setSightings(r.data || []);
        setState("ready");
      })
      .catch(() => setState("error"));
  };

  useEffect(load, [isAuthenticated]);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.peakName.trim()) return;
    setSaving(true);
    try {
      await api.post("/peakscan/sightings", { ...form, aiConfirmed: false });
      setForm({ peakName: "", heightM: "", seenFrom: "" });
      load();
    } catch {
      /* ignore */
    }
    setSaving(false);
  };

  const highest = sightings.reduce(
    (max, s) => (s.heightM && s.heightM > (max?.heightM || 0) ? s : max),
    null,
  );

  return (
    <div className="min-h-screen bg-mist px-4 pb-28 pt-20 font-sans text-ink">
      <SEO
        title="PeakScan — Identify Himalayan Peaks"
        description="Record and track the Himalayan peaks you have seen on your Subhayatri treks."
      />
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center gap-2">
          <Icon.Mountain className="h-7 w-7 text-pine" />
          <h1 className="text-2xl font-bold">PeakScan</h1>
        </div>
        <p className="mt-2 text-sm text-gray-600">
          Spot a mountain on your trek and log it. Your confirmed peaks appear on
          your traveller profile under “Peaks I've seen”.
        </p>

        {!isAuthenticated ? (
          <div className="mt-6">
            <EmptyState
              title="Sign in to log peaks"
              message="Log in as a traveller to record and track the peaks you have seen."
            />
          </div>
        ) : (
          <>
            <form
              onSubmit={submit}
              className="mt-6 rounded-2xl border border-gray-100 bg-white p-5"
            >
              <label className="block text-sm font-medium">Peak name</label>
              <input
                value={form.peakName}
                onChange={(e) => setForm({ ...form, peakName: e.target.value })}
                placeholder="e.g. Machhapuchhre"
                className="mt-1 min-h-[44px] w-full rounded-xl border border-gray-200 px-3"
                required
              />
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium">Height (m)</label>
                  <input
                    value={form.heightM}
                    onChange={(e) => setForm({ ...form, heightM: e.target.value })}
                    type="number"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-gray-200 px-3 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium">Seen from</label>
                  <input
                    value={form.seenFrom}
                    onChange={(e) => setForm({ ...form, seenFrom: e.target.value })}
                    placeholder="e.g. Pokhara"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-gray-200 px-3"
                  />
                </div>
              </div>
              <button
                disabled={saving}
                className="mt-4 min-h-[44px] w-full rounded-xl bg-pine font-semibold text-white disabled:opacity-60"
              >
                {saving ? "Saving..." : "Log this peak"}
              </button>
            </form>

            <h2 className="mt-8 mb-3 text-lg font-bold">Peaks I've seen</h2>
            {highest && (
              <p className="mb-3 text-sm text-gray-600">
                Highest peak seen:{" "}
                <strong>
                  {highest.peakName} ({highest.heightM.toLocaleString()} m)
                </strong>
              </p>
            )}
            {state === "loading" ? (
              <Skeleton rows={2} />
            ) : state === "error" ? (
              <ErrorState onRetry={load} />
            ) : sightings.length === 0 ? (
              <EmptyState
                title="No peaks logged yet"
                message="Record your first Himalayan peak above."
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {sightings.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl border border-gray-100 bg-white p-4"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-semibold">{s.peakName}</p>
                      {s.aiConfirmed && (
                        <span className="flex items-center gap-1 rounded-full bg-pine/10 px-2 py-0.5 text-[11px] font-semibold text-pine">
                          <Icon.Check className="h-3.5 w-3.5" /> AI-confirmed
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-gray-500 tabular-nums">
                      {s.heightM ? `${s.heightM.toLocaleString()} m` : "Height n/a"}
                      {s.seenFrom ? ` · seen from ${s.seenFrom}` : ""}
                      {" · "}
                      {new Date(s.createdAt).toLocaleDateString("en-GB")}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        <p className="mt-10 text-center text-[11px] text-gray-400">
          Peak data © OpenStreetMap contributors (ODbL)
        </p>
      </div>
    </div>
  );
}
