// PeakScan sightings (STEP 13). Travellers record peaks they have identified.
// The camera + on-device identification UI is a client feature; this API stores
// and lists confirmed sightings linked to the traveller profile.
const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const requireRole = require("../middleware/requireRole");
const prisma = require("../config/prisma");

// GET /api/peakscan/sightings — this traveller's sightings, newest first.
router.get(
  "/sightings",
  authMiddleware,
  requireRole("traveller"),
  async (req, res) => {
    try {
      const sightings = await prisma.peakSighting.findMany({
        where: { travellerId: req.user.id },
        orderBy: { createdAt: "desc" },
      });
      res.json(sightings);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },
);

// POST /api/peakscan/sightings — record a new sighting.
router.post(
  "/sightings",
  authMiddleware,
  requireRole("traveller"),
  async (req, res) => {
    try {
      const { peakName, heightM, lat, lon, seenFrom, aiConfirmed } = req.body;
      if (!peakName || !peakName.trim())
        return res.status(400).json({ error: "peakName is required" });
      const sighting = await prisma.peakSighting.create({
        data: {
          travellerId: req.user.id,
          peakName: peakName.trim(),
          heightM: heightM ? parseInt(heightM, 10) : null,
          lat: lat != null ? Number(lat) : null,
          lon: lon != null ? Number(lon) : null,
          seenFrom: seenFrom || null,
          aiConfirmed: !!aiConfirmed,
        },
      });
      res.status(201).json(sighting);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  },
);

module.exports = router;
