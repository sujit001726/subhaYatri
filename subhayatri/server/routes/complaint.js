// Complaints (STEP 6): a traveller opens a complaint on a completed booking;
// a superadmin resolves or rejects it. Trust Score is recomputed on changes.
const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const requireRole = require("../middleware/requireRole");
const prisma = require("../config/prisma");
const { computeAndSave } = require("../services/trustScore");

// POST /api/complaints — traveller opens a complaint on their completed booking.
router.post("/", authMiddleware, requireRole("traveller"), async (req, res) => {
  try {
    const { bookingId, reason } = req.body;
    if (!bookingId || !reason || !reason.trim())
      return res.status(400).json({ error: "bookingId and reason are required" });

    const booking = await prisma.booking.findFirst({
      where: { id: bookingId, travellerId: req.user.id, tripStatus: "completed" },
    });
    if (!booking)
      return res
        .status(403)
        .json({ error: "You can only complain about a trip you completed." });
    if (!booking.agentId)
      return res.status(400).json({ error: "This booking has no agency." });

    const existing = await prisma.complaint.findUnique({ where: { bookingId } });
    if (existing)
      return res.status(409).json({ error: "A complaint already exists for this booking." });

    const complaint = await prisma.complaint.create({
      data: {
        bookingId,
        travellerId: req.user.id,
        agentId: booking.agentId,
        reason: reason.trim(),
        status: "OPEN",
      },
    });
    await computeAndSave(booking.agentId);
    res.status(201).json(complaint);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/complaints — superadmin list.
router.get("/", authMiddleware, requireRole("superadmin"), async (req, res) => {
  try {
    const complaints = await prisma.complaint.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        booking: { select: { serialId: true, bookingType: true } },
        traveller: { select: { fullName: true, email: true } },
        agent: { select: { companyName: true } },
      },
    });
    res.json(complaints);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/complaints/:id — superadmin resolves or rejects.
router.put("/:id", authMiddleware, requireRole("superadmin"), async (req, res) => {
  try {
    const { decision } = req.body; // "resolve" | "reject"
    if (!["resolve", "reject"].includes(decision))
      return res.status(400).json({ error: "decision must be 'resolve' or 'reject'" });

    const complaint = await prisma.complaint.findUnique({ where: { id: req.params.id } });
    if (!complaint) return res.status(404).json({ error: "Complaint not found" });

    const updated = await prisma.complaint.update({
      where: { id: complaint.id },
      data: { status: decision === "resolve" ? "RESOLVED" : "REJECTED" },
    });
    await computeAndSave(complaint.agentId);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
