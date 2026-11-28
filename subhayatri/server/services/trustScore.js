// Trust Score 0-100 per agency (STEP 6).
// Weights: verification 30, rating 25, completion 20, response time 15,
// complaints -10 each capped at -30.
const prisma = require("../config/prisma");

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

async function computeBreakdown(agentId) {
  const agent = await prisma.agent.findUnique({ where: { id: agentId } });
  if (!agent) return null;

  // Verification (30): half for agency verified, half for share of APPROVED guides.
  const [guideTotal, guideApproved] = await Promise.all([
    prisma.guide.count({ where: { agentId } }),
    prisma.guide.count({ where: { agentId, verificationStatus: "APPROVED" } }),
  ]);
  const verifiedPart = agent.verified ? 15 : 0;
  const guideShare = guideTotal > 0 ? guideApproved / guideTotal : 1;
  const verification = verifiedPart + 15 * guideShare;

  // Rating (25): Bayesian average, prior 4.0 with weight of 5 reviews.
  const reviews = await prisma.review.findMany({
    where: { status: "approved", listing: { agentId } },
    select: { rating: true },
  });
  const n = reviews.length;
  const sum = reviews.reduce((a, r) => a + (r.rating || 0), 0);
  const bayes = (4.0 * 5 + sum) / (5 + n);
  const rating = (bayes / 5) * 25;

  // Completion (20): completed / confirmed bookings.
  const [confirmedCount, completedCount] = await Promise.all([
    prisma.booking.count({
      where: { agentId, status: { in: ["confirmed", "completed"] } },
    }),
    prisma.booking.count({ where: { agentId, tripStatus: "completed" } }),
  ]);
  const completionRate = confirmedCount > 0 ? completedCount / confirmedCount : 0;
  const completion = completionRate * 20;

  // Response time (15): median first reply in chat. Chat (STEP 8) is not wired
  // to timestamps yet, so award a neutral half until data exists.
  const response = 15 * 0.5;
  const responseKnown = false;

  // Complaints: -10 each (OPEN or RESOLVED count as valid), capped at -30.
  const complaints = await prisma.complaint.count({
    where: { agentId, status: { not: "REJECTED" } },
  });
  const complaintsPenalty = Math.min(complaints * 10, 30);

  const score = clamp(
    Math.round(verification + rating + completion + response - complaintsPenalty),
    0,
    100,
  );

  return {
    score,
    breakdown: {
      verification: Math.round(verification),
      rating: Math.round(rating),
      completion: Math.round(completion),
      response: Math.round(response),
      responseKnown,
      complaintsPenalty,
      reviewCount: n,
      guideApproved,
      guideTotal,
      completionRate: Math.round(completionRate * 100),
    },
  };
}

async function computeAndSave(agentId) {
  const result = await computeBreakdown(agentId);
  if (!result) return null;
  await prisma.trustScore.upsert({
    where: { agentId },
    update: { score: result.score, breakdown: result.breakdown },
    create: { agentId, score: result.score, breakdown: result.breakdown },
  });
  return result;
}

async function recomputeAll() {
  const agents = await prisma.agent.findMany({ select: { id: true } });
  for (const a of agents) {
    try {
      await computeAndSave(a.id);
    } catch (e) {
      console.error("[trustScore] recompute failed for", a.id, e.message);
    }
  }
  console.log(`[trustScore] recomputed ${agents.length} agencies`);
}

module.exports = { computeBreakdown, computeAndSave, recomputeAll };
