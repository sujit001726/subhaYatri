// Guide routes (STEP 3). All require an authenticated guide.
// A SUSPENDED guide can still read their data but cannot be assigned new treks
// (assignment is enforced in the booking/payment flow, STEP 7).

const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const requireRole = require("../middleware/requireRole");
const prisma = require("../config/prisma");
const { computeAndSave } = require("../services/trustScore");

router.use(authMiddleware, requireRole("guide"));

// Derive a plain-English licence status from expiry + verification state.
function licenceStatus(guide) {
  const now = new Date();
  const expiry = guide.certificateExpiry
    ? new Date(guide.certificateExpiry)
    : null;
  const expired = expiry ? expiry < now : false;
  return {
    verificationStatus: guide.verificationStatus,
    certificateExpiry: guide.certificateExpiry,
    expired,
    suspended: guide.verificationStatus === "SUSPENDED",
    daysToExpiry: expiry
      ? Math.ceil((expiry - now) / (1000 * 60 * 60 * 24))
      : null,
  };
}

// GET /api/guide/me — profile + licence status.
router.get("/me", async (req, res) => {
  try {
    const guide = await prisma.guide.findUnique({
      where: { id: req.user.id },
      omit: { password: true },
    });
    if (!guide) return res.status(404).json({ error: "Guide not found" });
    res.json({ ...guide, licence: licenceStatus(guide) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/guide/bookings — treks assigned to this guide, upcoming first.
router.get("/bookings", async (req, res) => {
  try {
    const bookings = await prisma.booking.findMany({
      where: { guideId: req.user.id },
      include: {
        listing: { select: { id: true, title: true, location: true, type: true } },
        traveller: { select: { id: true, fullName: true } },
      },
      orderBy: { startDate: "asc" },
    });
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/guide/bookings/:id/status — start or complete a trek (own bookings only).
router.put("/bookings/:id/status", async (req, res) => {
  try {
    const { action } = req.body;
    if (!["start", "complete"].includes(action))
      return res
        .status(400)
        .json({ error: "action must be 'start' or 'complete'" });

    const booking = await prisma.booking.findFirst({
      where: { id: req.params.id, guideId: req.user.id },
    });
    if (!booking)
      return res
        .status(404)
        .json({ error: "Booking not found or not assigned to you" });

    const tripStatus = action === "start" ? "active" : "completed";
    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: { tripStatus },
    });
    // Completing a trek changes the agency's completion rate — recompute Trust Score.
    if (tripStatus === "completed" && booking.agentId) {
      computeAndSave(booking.agentId).catch(() => {});
    }
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/guide/alerts — SOS + missed check-ins for this guide's own trips.
// CheckIn/SosEvent models arrive in STEP 12; until then this returns [].
router.get("/alerts", async (req, res) => {
  try {
    const hasSos = !!prisma.sosEvent;
    if (!hasSos) return res.json([]);
    const myBookingIds = (
      await prisma.booking.findMany({
        where: { guideId: req.user.id },
        select: { id: true },
      })
    ).map((b) => b.id);
    const alerts = await prisma.sosEvent.findMany({
      where: { bookingId: { in: myBookingIds }, status: { not: "CLOSED" } },
      orderBy: { createdAt: "desc" },
    });
    res.json(alerts);
  } catch (err) {
    res.json([]);
  }
});

module.exports = router;
