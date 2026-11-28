// AI itinerary generator for travellers (STEP 9). Generates a grounded
// day-by-day plan with permits and costs from the server's own route data.
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";
import SEO from "../components/SEO";
import Icon from "../components/icons";
import { ErrorState } from "../components/states";

const PINE = "#1D7447";
const npr = (n) => "NPR " + Number(n || 0).toLocaleString();

export default function ItineraryPage({ isAuthenticated }) {
  const navigate = useNavigate();
  const [routes, setRoutes] = useState([]);
  const [text, setText] = useState("");
  const [nationality, setNationality] = useState("FOREIGN");
  const [startDate, setStartDate] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | ready | error
  const [error, setError] = useState("");
  const [plan, setPlan] = useState(null);
  const [saved, setSaved] = useState(false);
  const [quoteMsg, setQuoteMsg] = useState("");

  // What to include in the cost estimate. Default: none => itinerary only.
  const COST_ITEMS = [
    { key: "guide", label: "Guide" },
    { key: "porter", label: "Porter" },
    { key: "lodging", label: "Stay" },
    { key: "food", label: "Food" },
    { key: "permits", label: "Permits" },
  ];
  const [include, setInclude] = useState({
    guide: false,
    porter: false,
    lodging: false,
    food: false,
    permits: false,
  });
  const anyCost = Object.values(include).some(Boolean);
  const toggle = (k) => setInclude((s) => ({ ...s, [k]: !s[k] }));

  useEffect(() => {
    api.get("/plan/routes").then((r) => setRoutes(r.data || [])).catch(() => {});
  }, []);

  const generate = async (e) => {
    e?.preventDefault();
    if (!text.trim()) return;
    setStatus("loading");
    setError("");
    setSaved(false);
    setQuoteMsg("");
    try {
      const res = await api.post("/plan/itinerary", {
        text,
        nationality,
        startDate: startDate || undefined,
      });
      setPlan(res.data);
      setStatus("ready");
    } catch (err) {
      setError(err.response?.data?.error || "Could not generate itinerary.");
      setStatus("error");
    }
  };

  const save = async () => {
    try {
      await api.post("/plan/itinerary/save", { itinerary: plan });
      setSaved(true);
    } catch {
      /* ignore */
    }
  };

  const requestQuotes = async () => {
    try {
      const res = await api.post("/plan/itinerary/quotes", {
        routeName: plan.routeName,
        region: plan.region,
      });
      setQuoteMsg(
        res.data.notified
          ? `Quote request sent to ${res.data.notified} verified ${res.data.notified === 1 ? "agency" : "agencies"}.`
          : res.data.message || "No agencies available.",
      );
    } catch {
      setQuoteMsg("Could not send quote request.");
    }
  };

  return (
    <div className="min-h-screen bg-mist px-4 pb-28 pt-20 font-sans text-ink">
      <SEO
        title="AI Trek Itinerary Planner"
        description="Generate a day-by-day Nepal trek itinerary with permits and costs."
      />
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center gap-2">
          <Icon.Sparkles className="h-7 w-7 text-pine" />
          <h1 className="text-2xl font-bold">AI Itinerary Planner</h1>
        </div>
        <p className="mt-2 text-sm text-gray-600">
          Pick a trek and we build a day-by-day plan with permits and a cost
          estimate for your nationality — from Subhayatri's own route data.
        </p>

        {/* Form */}
        <form onSubmit={generate} className="mt-6 rounded-2xl border border-gray-100 bg-white p-5">
          <label className="block text-sm font-medium">Which trek?</label>
          <input
            list="routeList"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="e.g. Annapurna Base Camp, Everest Base Camp, Langtang…"
            className="mt-1 min-h-[44px] w-full rounded-xl border border-gray-200 px-3"
            required
          />
          <datalist id="routeList">
            {routes.map((r) => (
              <option key={r.id} value={r.name} />
            ))}
          </datalist>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium">Nationality</label>
              <select
                value={nationality}
                onChange={(e) => setNationality(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-gray-200 px-3"
              >
                <option value="NEPALI">Nepali</option>
                <option value="SAARC">SAARC (India, etc.)</option>
                <option value="FOREIGN">Foreign</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium">Start date (optional)</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border border-gray-200 px-3 tabular-nums"
              />
            </div>
          </div>
          {/* What do you need? Default is the day-by-day plan only. */}
          <div className="mt-4">
            <p className="text-sm font-medium">What should we include?</p>
            <p className="text-xs text-gray-400">
              You always get the day-by-day plan and permits. Add cost lines
              only if you want them.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {COST_ITEMS.map((c) => (
                <button
                  type="button"
                  key={c.key}
                  onClick={() => toggle(c.key)}
                  aria-pressed={include[c.key]}
                  className="min-h-[40px] rounded-full border-2 px-4 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-marigold focus-visible:ring-offset-2"
                  style={
                    include[c.key]
                      ? { background: PINE, borderColor: PINE, color: "#fff" }
                      : { borderColor: "#D1D5DB", color: "#374151" }
                  }
                >
                  {include[c.key] ? "✓ " : ""}
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <button
            disabled={status === "loading"}
            className="mt-4 min-h-[44px] w-full rounded-xl font-semibold text-white disabled:opacity-60"
            style={{ background: PINE }}
          >
            {status === "loading" ? "Generating…" : "Generate itinerary"}
          </button>
        </form>

        {status === "error" && (
          <div className="mt-6">
            <ErrorState title="Couldn't build that plan" message={error} onRetry={generate} />
          </div>
        )}

        {status === "ready" && plan && (
          <div className="mt-8 space-y-6">
            {/* Summary */}
            <div className="rounded-2xl border border-gray-100 bg-white p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold">{plan.routeName}</h2>
                {plan.guideRequired && (
                  <span className="rounded-full bg-marigold/20 px-2.5 py-1 text-[11px] font-semibold text-gold-text">
                    Licensed guide required
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-gray-500">
                {plan.region} · {plan.difficulty || "moderate"} ·{" "}
                {plan.days.length} days · max altitude{" "}
                <span className="tabular-nums">{plan.maxAltitudeM?.toLocaleString()} m</span>
              </p>
            </div>

            {/* Day-by-day timeline */}
            <div className="rounded-2xl border border-gray-100 bg-white p-5">
              <h3 className="mb-3 font-bold">Day by day</h3>
              <ol className="relative border-l-2 border-pine/20 pl-5">
                {plan.days.map((d) => (
                  <li key={d.day} className="mb-5 last:mb-0">
                    <span className="absolute -left-[7px] mt-1 h-3 w-3 rounded-full bg-pine" />
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="font-semibold">Day {d.day}</span>
                      {d.date && (
                        <span className="text-xs text-gray-400 tabular-nums">{d.date}</span>
                      )}
                      <span className="text-xs text-gray-400 tabular-nums">
                        ~{d.walkingHours}h · sleep {d.sleepAltitudeM?.toLocaleString()} m
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">
                      {d.from} → <strong>{d.to}</strong>
                    </p>
                  </li>
                ))}
              </ol>
            </div>

            {/* Permits checklist */}
            <div className="rounded-2xl border border-gray-100 bg-white p-5">
              <h3 className="mb-3 font-bold">Permits</h3>
              <ul className="space-y-2">
                {plan.permits.map((p) => (
                  <li key={p.name} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <Icon.Check className="h-4 w-4 text-pine" />
                      {p.name}
                      {p.guideRequired && (
                        <span className="text-[11px] text-gold-text">(guide required)</span>
                      )}
                    </span>
                    {include.permits && (
                      <span className="tabular-nums font-medium">{npr(p.feeNpr)}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {/* Cost table — only the lines the traveller asked for. */}
            {anyCost ? (
              <div className="rounded-2xl border border-gray-100 bg-white p-5">
                <h3 className="mb-3 font-bold">Estimated cost (NPR)</h3>
                <table className="w-full text-sm">
                  <tbody>
                    {COST_ITEMS.filter((c) => include[c.key]).map((c) => (
                      <tr key={c.key} className="border-b border-gray-50">
                        <td className="py-1.5 text-gray-600">{c.label}</td>
                        <td className="py-1.5 text-right tabular-nums">
                          {npr(plan.estimate[c.key])}
                        </td>
                      </tr>
                    ))}
                    <tr>
                      <td className="py-2 font-bold">Total</td>
                      <td className="py-2 text-right font-bold tabular-nums text-pine">
                        {npr(
                          COST_ITEMS.filter((c) => include[c.key]).reduce(
                            (a, c) => a + (plan.estimate[c.key] || 0),
                            0,
                          ),
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
                <p className="mt-2 text-[11px] text-gray-400">
                  Guide and porter are one each for the whole group (shared), so
                  the per-person cost drops in a group. Food and lodging are per
                  person. Final price depends on the agency and group size.
                </p>
              </div>
            ) : (
              <p className="text-center text-xs text-gray-400">
                Showing the itinerary only. Tick Guide, Porter, Stay, Food or
                Permits above to see cost estimates.
              </p>
            )}

            {/* Actions */}
            {isAuthenticated ? (
              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  onClick={save}
                  disabled={saved}
                  className="min-h-[44px] flex-1 rounded-xl border-2 font-semibold disabled:opacity-60"
                  style={{ borderColor: PINE, color: PINE }}
                >
                  {saved ? "Saved ✓" : "Save itinerary"}
                </button>
                <button
                  onClick={requestQuotes}
                  className="min-h-[44px] flex-1 rounded-xl font-semibold text-white"
                  style={{ background: PINE }}
                >
                  Request quotes
                </button>
              </div>
            ) : (
              <button
                onClick={() => navigate("/login")}
                className="min-h-[44px] w-full rounded-xl font-semibold text-white"
                style={{ background: PINE }}
              >
                Log in to save & request quotes
              </button>
            )}
            {quoteMsg && <p className="text-center text-sm text-pine">{quoteMsg}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
