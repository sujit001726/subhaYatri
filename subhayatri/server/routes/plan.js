const express = require("express");
const router = express.Router();
const { GoogleGenerativeAI } = require("@google/generative-ai");
const authMiddleware = require("../middleware/authMiddleware");
const prisma = require("../config/prisma");
require("dotenv").config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// per-user rate limits: 20 messages/day, 5 messages/minute.
// Daily counts live in the UsageCounter table so they survive server restarts.
// The per-minute throttle stays in memory — it is a short rolling window where
// resetting on restart is harmless.
const DAILY_LIMIT = 20;
const MINUTE_LIMIT = 5;
const RATE_KIND = "plan_chat";
const minuteBuckets = new Map();

async function checkRateLimit(userId) {
  const uid = String(userId);
  const now = Date.now();
  const day = new Date().toISOString().slice(0, 10); // YYYY-MM-DD (UTC)

  // Per-minute throttle (in-memory, ephemeral).
  const bucket = minuteBuckets.get(uid);
  if (!bucket || now - bucket.ts > 60_000) {
    minuteBuckets.set(uid, { count: 0, ts: now });
  }
  const minute = minuteBuckets.get(uid);

  // Daily count, persisted.
  const existing = await prisma.usageCounter.findUnique({
    where: { userId_kind_day: { userId: uid, kind: RATE_KIND, day } },
  });
  const dailyCount = existing?.count || 0;

  if (dailyCount >= DAILY_LIMIT)
    return {
      allowed: false,
      reason: `Daily limit of ${DAILY_LIMIT} messages reached. Resets tomorrow.`,
      remaining: 0,
    };
  if (minute.count >= MINUTE_LIMIT) {
    const wait = Math.ceil((60_000 - (now - minute.ts)) / 1000);
    return {
      allowed: false,
      reason: `Too many requests. Please wait ${wait}s.`,
      remaining: DAILY_LIMIT - dailyCount,
    };
  }

  minute.count++;
  const updated = await prisma.usageCounter.upsert({
    where: { userId_kind_day: { userId: uid, kind: RATE_KIND, day } },
    update: { count: { increment: 1 } },
    create: { userId: uid, kind: RATE_KIND, day, count: 1 },
  });
  return { allowed: true, remaining: Math.max(0, DAILY_LIMIT - updated.count) };
}

// Common words that must not drive matching (every seed description says
// "best value", so "best" would otherwise match everything).
const STOPWORDS = new Set([
  "best", "show", "me", "the", "for", "and", "with", "want", "need", "good",
  "top", "nepal", "please", "can", "you", "plan", "my", "trip", "find", "that",
  "looking", "suggest", "recommend", "some", "any", "about", "give", "list",
  "trek", "tour", "hotel", "package", "stay", "packages",
]);

const AGENT_SELECT = {
  agent: { select: { id: true, companyName: true, verified: true } },
};

async function fetchRelevantListings(query) {
  try {
    const q = (query || "").toLowerCase();

    // Intent: what kind of listing?
    let type;
    if (/\b(hotel|stay|lodge|homestay|room|accommodation)\b/.test(q)) type = "hotel";
    else if (/\b(trek|trekking|hike|base camp|trail|climb)\b/.test(q)) type = "trekking";
    else if (/\b(tour|package|safari|cultural|pilgrimage|sightseeing|wildlife)\b/.test(q))
      type = "travel";

    // Meaningful keywords (e.g. a place name) — title/location only, no description.
    const keywords = q
      .split(/\s+/)
      .map((w) => w.replace(/[^a-z]/g, ""))
      .filter((w) => w.length > 3 && !STOPWORDS.has(w));
    const orClauses = keywords.flatMap((k) => [
      { title: { contains: k, mode: "insensitive" } },
      { location: { contains: k, mode: "insensitive" } },
    ]);

    const where = { isActive: true };
    if (type) where.type = type;
    if (orClauses.length) where.OR = orClauses;

    let listings = await prisma.listing.findMany({
      where,
      include: AGENT_SELECT,
      take: 6,
      orderBy: { avgRating: "desc" },
    });
    // Fallbacks so the assistant always has something relevant to show.
    if (!listings.length && type) {
      listings = await prisma.listing.findMany({
        where: { isActive: true, type },
        include: AGENT_SELECT,
        take: 6,
        orderBy: { avgRating: "desc" },
      });
    }
    if (!listings.length) {
      listings = await prisma.listing.findMany({
        where: { isActive: true },
        include: AGENT_SELECT,
        take: 6,
        orderBy: { avgRating: "desc" },
      });
    }
    return listings;
  } catch (err) {
    console.error("[fetchRelevantListings]", err.message);
    return [];
  }
}

function buildListingContext(listings) {
  if (!listings.length)
    return "No specific listings found in the database for this query.";
  return listings
    .map((l) =>
      [
        `LISTING_ID:${l.id}`,
        `Title: ${l.title}`,
        `Type: ${l.type}`,
        `Price: NPR ${parseFloat(l.price).toLocaleString()}`,
        `Duration: ${l.duration} day(s)`,
        `Location: ${l.location || "Nepal"}`,
        `Difficulty: ${l.difficulty || "N/A"}`,
        `Best Seasons: ${(l.bestSeasons || []).join(", ") || "Year-round"}`,
        `Tags: ${(l.tags || []).join(", ") || "N/A"}`,
        `Agent: ${l.agent?.companyName || "Subhayatri Partner"} (AGENT_ID:${l.agent?.id || ""})`,
        `Verified: ${l.agent?.verified ? "Yes" : "No"}`,
        `Description: ${(l.description || "").slice(0, 200)}`,
      ].join("\n"),
    )
    .join("\n\n---\n\n");
}

function buildSystemPrompt(listingContext, userName) {
  return `You are Subhayatri AI — a professional, warm, and knowledgeable Nepal travel planning assistant.

Your personality:
- Expert in Nepal travel: trekking, hotels, cultural tours, wildlife safaris
- Warm but professional — like a seasoned local guide
- Concise and actionable — no fluff
- Always suggest real listings from the database when relevant

IMPORTANT FORMATTING RULES:
1. When you mention a listing: [[LISTING:listing_id|Display Text]]
2. When you mention an agent/company: [[AGENT:agent_id|Company Name]]
3. For itineraries, use numbered days: "Day 1:", "Day 2:", etc.
4. Keep responses under 400 words unless the user asks for a full itinerary.
5. Always end with a helpful follow-up question or suggestion.

Current user: ${userName}

AVAILABLE LISTINGS FROM DATABASE:
${listingContext}`;
}

// Knowledge base for common Nepal travel questions, answered without any
// external AI. Each entry: a test regex and the answer.
const KNOWLEDGE = [
  {
    test: /best time|best season|when (to|should|is).*(visit|go|trek|travel)|which (month|season)|weather|climate|rainy|monsoon/,
    answer:
      "The best time to visit Nepal is autumn, from late September to November — clear skies, stable weather and the sharpest mountain views, which makes it peak trekking season. Spring (March to May) is the second-best window: warmer, with rhododendron blooms, and good for higher climbs. Monsoon (June to August) brings rain, cloud and leeches, though rain-shadow areas like Upper Mustang stay dry. Winter (December to February) is cold and quiet — fine for lower treks like Poon Hill, but high passes can be snow-blocked.",
  },
  {
    test: /permit|tims|acap|conservation area|restricted area/,
    answer:
      "Most treks need two permits: a TIMS card plus the relevant conservation-area or national-park permit (ACAP for Annapurna, Sagarmatha for Everest, Langtang National Park). Restricted areas such as Manaslu and Upper Mustang also require a special Restricted Area Permit and a licensed guide. Fees depend on your nationality — Nepali, SAARC or foreign. Open the Day-by-day itinerary planner to see the exact permits and fees for your trek.",
  },
  {
    test: /altitude|acclimat|\bams\b|mountain sick|high altitude|elevation/,
    answer:
      "Above 3,000 m, climb slowly: try not to raise your sleeping altitude by more than about 500 m per day, and take a rest day roughly every 1,000 m of gain. Drink plenty of water, avoid alcohol, and watch for headache, nausea or dizziness — if symptoms get worse, descend. This is general mountain-safety guidance, not medical advice; see a doctor before a high-altitude trek.",
  },
  {
    test: /\bvisa\b|entry requirement|arrival/,
    answer:
      "Most nationalities can get a visa on arrival at Kathmandu airport or land borders. Bring a passport valid 6+ months, a passport photo and the fee in cash (USD): roughly $30 for 15 days, $50 for 30 days, $125 for 90 days. Indian nationals don't need a visa. Always check the latest rules before you fly.",
  },
  {
    test: /budget|how much|cost of|money|currency|expensive|cheap|price range|per day/,
    answer:
      "On the trail, food and a teahouse room run about NPR 2,000–3,500 per person per day. A licensed guide (around NPR 3,000/day) and a porter (around NPR 2,000/day) are shared across your group, so a small group pays much less per person. Permits are extra and depend on your nationality. So a solo guided trekker might spend roughly NPR 6,000–7,000/day, while two or three friends sharing a guide pay closer to NPR 3,500–4,500 each. Tell me your group size and I'll estimate it.",
  },
  {
    test: /how (long|many days)|duration|days (do|does|needed|required)|how many day/,
    answer:
      "Short treks like Poon Hill take 4–5 days. Classic treks such as Annapurna Base Camp or Langtang run 7–11 days. Everest Base Camp and Manaslu Circuit need about 12–16 days including acclimatisation. Add a buffer day or two for weather and flight delays, especially around Lukla. I can build a day-by-day plan for any of these.",
  },
  {
    test: /packing|\bpack\b|gear|equipment|what.*(wear|to carry)|kit list|sleeping bag/,
    answer:
      "Dress in layers: a moisture-wicking base, a fleece, a down jacket and a waterproof shell. Bring broken-in boots, a warm sleeping bag (comfort to about -10°C for high treks), sun protection, a headlamp, a small first-aid kit and water purification. Trekking poles help on descents. Teahouses provide bedding and meals, so pack light — porters carry around 15 kg.",
  },
  {
    test: /difficult|how hard|is it hard|easy|fitness|fit enough|tough|strenuous/,
    answer:
      "Difficulty comes from altitude and daily walking hours, not technical skill — most teahouse treks need no climbing. Easy: Poon Hill. Moderate: Annapurna Base Camp and Langtang (5–7 hours a day, up to about 4,000 m). Hard: Everest Base Camp and Manaslu (long days and passes above 5,000 m). Good general fitness and some hill-walking practice is enough for most routes.",
  },
  {
    test: /\bsafe|safety|solo|alone|need a guide|guide required|is it dangerous/,
    answer:
      "Nepal is generally safe for trekkers. Since 2023 a licensed guide is required for most national-park treks, and restricted areas like Manaslu and Upper Mustang always require one. Trek with a verified agency, share your itinerary, carry a charged phone and learn the signs of altitude sickness. On Subhayatri every agency is document-verified and guide licences are checked.",
  },
  {
    test: /\bfood|eat|cuisine|meal|dal bhat|vegetarian/,
    answer:
      "Teahouses serve dal bhat (lentils, rice and vegetables — refillable and great trekking fuel), plus noodles, momos, soups and eggs. Stick to freshly cooked hot food and bottled or purified water, and go easy on meat at very high altitude where refrigeration is poor. Budget roughly NPR 2,000–3,000 a day for meals on trek.",
  },
  {
    test: /language|speak english|do they speak|nepali/,
    answer:
      "Nepali is the national language, but English is widely spoken in tourist areas, hotels and by guides, so you'll get by easily. A few words go a long way — 'Namaste' for hello and 'dhanyabad' for thank you.",
  },
  {
    test: /internet|wifi|\bsim\b|connectivity|network|mobile data|phone signal/,
    answer:
      "Buy a local SIM (Ncell or NTC) at the airport for cheap data; coverage is good in cities and many trekking villages but patchy at high altitude. Teahouses often sell WiFi by the hour. Don't rely on signal for emergencies on remote routes.",
  },
];

function answerKnowledge(m) {
  const hit = KNOWLEDGE.find((k) => k.test.test(m));
  return hit ? hit.answer : null;
}

// Verified-options reply (optionally prefixed with a knowledge answer).
function listingReply(knowledge, listings) {
  const lines = [];
  if (knowledge) lines.push(knowledge + "\n");
  if (!listings.length) {
    lines.push(
      "I couldn't find a matching listing right now. Try a specific trek like Annapurna Base Camp, Everest Base Camp, Langtang, Poon Hill or Manaslu — or use the Day-by-day itinerary planner for a full plan.",
    );
    return lines.join("\n");
  }
  lines.push("Here are some verified options I found:");
  listings.slice(0, 5).forEach((l, i) => {
    const price = Number(l.price || 0).toLocaleString();
    const company = l.agent?.companyName || l.companyName || "a verified partner";
    const agentId = l.agent?.id || l.agentId || "";
    const verified = l.agent?.verified ? " ✓ verified" : "";
    const dur = l.duration ? `, ${l.duration} day(s)` : "";
    lines.push(
      `${i + 1}. [[LISTING:${l.id}|${l.title}]] — NPR ${price}${dur} with [[AGENT:${agentId}|${company}]]${verified}`,
    );
  });
  lines.push(
    "\nTell me your budget, dates or preferred region and I'll narrow it down.",
  );
  return lines.join("\n");
}

// "How do I plan X" answer, tailored when we recognise the route.
function planningAnswer(route) {
  if (route) {
    const seasons =
      route.bestSeasons && route.bestSeasons.length
        ? route.bestSeasons.join(" or ")
        : "autumn or spring";
    const permits =
      route.permitIds && route.permitIds.length
        ? route.permitIds.join(", ")
        : "TIMS and the relevant park permit";
    return [
      `Here's how to plan the ${route.name}:`,
      ``,
      `• Season: go in ${seasons} for the clearest weather.`,
      `• Length & grade: about ${route.minDays}–${route.maxDays} days, ${route.difficulty || "moderate"}. Build in rest days above 3,000 m to acclimatise.`,
      `• Permits: ${permits} — fees depend on your nationality (Nepali, SAARC or foreign).`,
      `• Guide & agency: book a verified agency; a licensed guide is required on restricted routes and most national parks.`,
      `• Budget: about NPR 2,000–3,500 per person a day for food and lodging, plus a shared guide (~NPR 3,000/day) and porter (~NPR 2,000/day) split across your group, and permits.`,
      ``,
      `Open the **Day-by-day itinerary** planner at the top for the full schedule, permits and cost for your nationality.`,
    ].join("\n");
  }
  return [
    `Here's how to plan a Nepal trek:`,
    ``,
    `• Pick a route and season — autumn (Sept–Nov) and spring (Mar–May) are best.`,
    `• Check the permits and whether a licensed guide is required.`,
    `• Allow rest days above 3,000 m to acclimatise.`,
    `• Budget: about NPR 2,000–3,500 per person a day for food and lodging, plus a shared guide and porter if you hire them.`,
    ``,
    `Tell me which trek — Annapurna Base Camp, Everest Base Camp, Langtang, Poon Hill or Manaslu — and I'll build a day-by-day plan with permits and costs.`,
  ].join("\n");
}

// Local assistant used when no Gemini key is configured (or Gemini fails).
// It analyses the question first: planning questions get a planning answer,
// knowledge questions get a direct answer, and only search/browse requests
// return verified listings (with the [[LISTING]]/[[AGENT]] link tags).
async function buildLocalReply(message, listings) {
  const m = (message || "").toLowerCase().trim();

  // Greeting.
  if (/^(hi|hello|hey|namaste|yo|hola|good (morning|evening|afternoon))\b/.test(m))
    return "Namaste! I'm the Subhayatri assistant. Ask me about the best time to visit, permits, costs or altitude safety — or tell me a trek, hotel or region and I'll suggest verified options.";

  const knowledge = answerKnowledge(m);
  const isQuestion =
    /\?\s*$/.test(m) ||
    /^(what|when|how|why|where|which|who|do|does|is|are|can|should|could|will|tell me)\b/.test(
      m,
    );
  const hasSearchVerb =
    /\b(show|find|recommend|suggest|list|book|browse|looking for|options?|give me)\b/.test(
      m,
    );
  const mentionsListing =
    /\b(hotels?|stay|lodge|homestay|packages?|tours?|safari)\b/.test(m);
  const isSearch = hasSearchVerb || (mentionsListing && !isQuestion);
  const planningQuestion =
    /\b(plan|prepare|organ(ise|ize)|arrange|get ready|itinerary)\b/.test(m) &&
    (isQuestion || /\bplan\b/.test(m));

  // Confident route match only (needs a strong signal, so "Annapurna Circuit"
  // — which we don't have — won't be mistaken for Manaslu or ABC).
  let matchedRoute = null;
  try {
    const routes = await prisma.route.findMany();
    let best = null;
    let bestScore = 0;
    const GENERIC = new Set(["trek", "trekking", "tour", "overland", "valley"]);
    for (const r of routes) {
      const hay = `${r.name} ${r.region}`.toLowerCase();
      const words = new Set(
        hay.split(/\s+/).filter((w) => w.length > 3 && !GENERIC.has(w)),
      );
      let score = 0;
      for (const w of words) if (m.includes(w)) score++;
      if (/everest|ebc/.test(m) && r.region === "Khumbu") score += 3;
      if (/annapurna base/.test(m) && r.name.toLowerCase().includes("annapurna base")) score += 3;
      if (/langtang/.test(m) && r.region === "Langtang") score += 3;
      if (/(poon|ghorepani)/.test(m) && r.name.toLowerCase().includes("poon")) score += 3;
      if (/manaslu/.test(m) && r.region === "Manaslu") score += 3;
      if (score > bestScore) {
        bestScore = score;
        best = r;
      }
    }
    if (bestScore >= 2) matchedRoute = best;
  } catch (_) {
    /* routes may not be seeded */
  }

  // 1) Explicit search → verified listings.
  if (isSearch) return listingReply(knowledge, listings);

  // 2) Planning question → a planning answer (route-aware).
  if (planningQuestion) return planningAnswer(matchedRoute);

  // 3) Knowledge question → direct answer.
  if (knowledge) {
    let out = knowledge;
    if (matchedRoute && /itinerar|day by day/.test(m))
      out += `\n\nWant a day-by-day plan for ${matchedRoute.name}? Open the Day-by-day itinerary planner at the top.`;
    return out;
  }

  // 4) Any other question we can't answer specifically → say what we can do.
  if (isQuestion)
    return "I can help with the best time to visit, permits, altitude safety, costs, trek difficulty and day-by-day plans. Ask me any of those, or tell me a trek, hotel or region and I'll suggest verified options.";

  // 5) Otherwise treat it as a browse.
  return listingReply(knowledge, listings);
}

router.post("/chat", authMiddleware, async (req, res) => {
  try {
    const { message, history = [] } = req.body;
    if (!message?.trim())
      return res.status(400).json({ error: "Message required" });

    const userName =
      req.user?.fullName || req.user?.email?.split("@")[0] || "Traveller";

    // The local assistant is free, so chat is unlimited. Only apply the daily
    // limit when a paid Gemini key is configured (to protect that quota).
    // remaining = null means unlimited; the client hides the counter.
    let remaining = null;
    if (process.env.GEMINI_API_KEY) {
      const limit = await checkRateLimit(req.user.id);
      if (!limit.allowed)
        return res.status(429).json({ error: limit.reason, remaining: 0 });
      remaining = limit.remaining;
    }

    const relevantListings = await fetchRelevantListings(message);

    const listingRefs = {};
    relevantListings.forEach((l) => {
      listingRefs[l.id] = {
        id: l.id,
        title: l.title,
        agentId: l.agentId,
        agentName: l.agent?.companyName,
      };
    });

    let responseText;
    // Use real Gemini when a key is configured; otherwise (or on failure) answer
    // locally from our own data so the assistant always works.
    if (process.env.GEMINI_API_KEY) {
      try {
        const listingContext = buildListingContext(relevantListings);
        const systemPrompt = buildSystemPrompt(listingContext, userName);
        const model = genAI.getGenerativeModel({
          model: "gemini-2.5-flash",
          systemInstruction: { parts: [{ text: systemPrompt }] },
        });
        const geminiHistory = history.map((h) => ({
          role: h.role === "assistant" ? "model" : "user",
          parts: [{ text: h.content || " " }],
        }));
        const chat = model.startChat({ history: geminiHistory });
        const result = await chat.sendMessage([{ text: message }]);
        responseText = result.response.text();
      } catch (gErr) {
        console.warn("[Plan chat] Gemini failed, using local reply:", gErr.message);
        responseText = await buildLocalReply(message, relevantListings);
      }
    } else {
      responseText = await buildLocalReply(message, relevantListings);
    }

    res.json({ reply: responseText, listingRefs, remaining });
  } catch (err) {
    console.error("[Plan chat error]", err.message);
    const isQuota =
      err.message?.includes("429") || err.message?.includes("quota");
    res.status(500).json({
      error: isQuota
        ? "The AI is temporarily rate-limited. Please wait a moment and try again."
        : "Something went wrong. Please try again.",
    });
  }
});

// ── Itinerary generator (STEP 9) ───────────────────────────────────────────
const { generateItinerary } = require("../services/itinerary");

// GET /api/plan/routes — list routes for the UI.
router.get("/routes", async (req, res) => {
  try {
    const routes = await prisma.route.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, region: true, minDays: true, maxDays: true, difficulty: true },
    });
    res.json(routes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/plan/itinerary { text, nationality, startDate? }
router.post("/itinerary", authMiddleware, async (req, res) => {
  try {
    const { text, nationality, startDate } = req.body;
    if (!text || !text.trim())
      return res.status(400).json({ error: "Tell us which trek you want (e.g. Annapurna Base Camp)." });

    const result = await generateItinerary({ text, nationality, startDate });
    if (result.error === "no_match")
      return res.status(404).json({
        error:
          "We couldn't match that to a known trek. Try Annapurna Base Camp, Everest Base Camp, Langtang, Poon Hill or Manaslu.",
      });

    res.json(result);
  } catch (err) {
    console.error("[itinerary]", err);
    res.status(500).json({ error: "Could not generate itinerary" });
  }
});

// POST /api/plan/itinerary/save — save to the traveller's itineraries.
router.post("/itinerary/save", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "traveller")
      return res.status(403).json({ error: "Only travellers can save itineraries" });
    const { itinerary } = req.body;
    if (!itinerary || !itinerary.routeId)
      return res.status(400).json({ error: "A generated itinerary is required" });

    const traveller = await prisma.traveller.findUnique({ where: { id: req.user.id } });
    const saved = Array.isArray(traveller.savedItineraries) ? traveller.savedItineraries : [];
    saved.unshift({ ...itinerary, savedAt: new Date().toISOString() });
    await prisma.traveller.update({
      where: { id: req.user.id },
      data: { savedItineraries: saved.slice(0, 20) },
    });
    res.json({ message: "Itinerary saved", count: Math.min(saved.length, 20) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/plan/itinerary/quotes — notify up to 3 verified agencies that run
// trekking listings in the itinerary's region.
router.post("/itinerary/quotes", authMiddleware, async (req, res) => {
  try {
    const { routeName, region } = req.body;
    const agents = await prisma.agent.findMany({
      where: {
        verified: true,
        listings: { some: { isActive: true, type: "trekking" } },
      },
      take: 3,
      select: { id: true, companyName: true },
    });
    if (agents.length === 0)
      return res.json({ notified: 0, message: "No verified trekking agencies available yet." });

    const who =
      req.user.fullName || req.user.email?.split("@")[0] || "A traveller";
    for (const a of agents) {
      await prisma.notification.create({
        data: {
          companyName: a.companyName || "",
          agentId: a.id,
          type: "quote",
          title: "New quote request",
          message: `${who} requested a quote for ${routeName || region || "a trek"}.`,
        },
      });
    }
    res.json({ notified: agents.length, agencies: agents.map((a) => a.companyName) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
