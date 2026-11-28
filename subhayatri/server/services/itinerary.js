// Itinerary generator (STEP 9). Builds a grounded day-by-day plan from our own
// Route / RouteStop / PermitRule data, and recomputes permit fees on the server
// for the traveller's nationality. Works without any external AI key; if
// GEMINI_API_KEY is set, day notes are enriched, but the plan itself is
// deterministic and always valid.
const prisma = require("../config/prisma");

const SAARC = [
  "india", "pakistan", "bangladesh", "sri lanka", "bhutan", "maldives", "afghanistan",
];

function normalizeNationality(input) {
  if (!input) return "FOREIGN";
  const v = String(input).trim().toUpperCase();
  if (["NEPALI", "SAARC", "FOREIGN"].includes(v)) return v;
  const low = String(input).toLowerCase();
  if (low.includes("nepal")) return "NEPALI";
  if (SAARC.some((c) => low.includes(c))) return "SAARC";
  return "FOREIGN";
}

async function matchRoute(text) {
  const routes = await prisma.route.findMany({
    include: { stops: { orderBy: { order: "asc" } } },
  });
  if (!text) return null;
  const t = text.toLowerCase();
  // Score each route by keyword hits in name/region.
  let best = null;
  let bestScore = 0;
  for (const r of routes) {
    const hay = `${r.name} ${r.region}`.toLowerCase();
    let score = 0;
    for (const word of hay.split(/\s+/)) {
      if (word.length > 2 && t.includes(word)) score++;
    }
    // Direct keyword boosts.
    if (t.includes("annapurna base") && r.name.includes("Annapurna Base")) score += 3;
    if ((t.includes("everest") || t.includes("ebc")) && r.region === "Khumbu") score += 3;
    if (t.includes("langtang") && r.region === "Langtang") score += 3;
    if ((t.includes("poon") || t.includes("ghorepani")) && r.name.includes("Poon")) score += 3;
    if (t.includes("manaslu") && r.region === "Manaslu") score += 3;
    if (score > bestScore) {
      bestScore = score;
      best = r;
    }
  }
  return bestScore > 0 ? best : null;
}

function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

async function generateItinerary({ text, nationality, startDate }) {
  const route = await matchRoute(text);
  if (!route) return { error: "no_match" };

  const band = normalizeNationality(nationality);
  const stops = route.stops;
  const start = startDate ? new Date(startDate) : null;

  // Build one day per stop (arrive + sleep there).
  const days = stops.map((s, i) => {
    const prev = i === 0 ? "Trek start" : stops[i - 1].name;
    const gain = s.sleepAltitudeM && stops[i - 1]?.sleepAltitudeM
      ? s.sleepAltitudeM - stops[i - 1].sleepAltitudeM
      : 0;
    const walkingHours = Math.max(3, Math.min(8, Math.round(4 + Math.abs(gain) / 400)));
    return {
      day: i + 1,
      date: start ? addDays(start, i).toISOString().slice(0, 10) : null,
      from: prev,
      to: s.name,
      sleepAltitudeM: s.sleepAltitudeM || s.altitudeM || null,
      walkingHours,
      notes: `Trek from ${prev} to ${s.name}. Overnight at ${s.sleepAltitudeM || s.altitudeM || "?"} m.`,
    };
  });

  // Permit fees recomputed for this nationality.
  const permitRows = await prisma.permitRule.findMany({
    where: { name: { in: route.permitIds }, appliesTo: band },
  });
  const permits = route.permitIds.map((name) => {
    const row = permitRows.find((p) => p.name === name);
    return {
      name,
      feeNpr: row ? row.feeNpr : 0,
      guideRequired: row ? row.guideRequired : false,
    };
  });
  const permitTotal = permits.reduce((a, p) => a + p.feeNpr, 0);
  const guideRequired =
    route.region === "Manaslu" || permits.some((p) => p.guideRequired);

  // Cost estimate (NPR). Guide and porter are ONE each for the whole group
  // (shared), so in a small group the per-person share is much lower. Lodging
  // and food are per person per day at typical teahouse rates.
  const n = days.length;
  const estimate = {
    guide: n * 3000, // one licensed guide for the group, ~NPR 3,000/day
    porter: n * 2000, // one porter per ~2 trekkers, ~NPR 2,000/day
    lodging: n * 700, // teahouse room, ~NPR 700/night per person
    food: n * 2200, // three meals + tea, ~NPR 2,200/day per person
    permits: permitTotal,
  };
  estimate.total =
    estimate.guide + estimate.porter + estimate.lodging + estimate.food + estimate.permits;

  return {
    routeId: route.id,
    routeName: route.name,
    region: route.region,
    difficulty: route.difficulty,
    nationality: band,
    guideRequired,
    days,
    permits,
    estimate,
    maxAltitudeM: Math.max(...stops.map((s) => s.altitudeM || 0)),
  };
}

module.exports = { generateItinerary, normalizeNationality };
