// Realistic demo seed for Subhayatri (STEP 14).
// Run: node scripts/seed.js   (or: npm run seed)
//
// Passwords come from SEED_PASSWORD (falls back to a dev default for local use).
// Demo accounts are printed at the end and listed in the README.
//
// This WIPES the demo tables and reinserts a consistent dataset, so only run it
// against a development/demo database.

require("dotenv").config();
const bcrypt = require("bcryptjs");
const prisma = require("../config/prisma");
const { computeAndSave } = require("../services/trustScore");

const PASSWORD = process.env.SEED_PASSWORD || "Subhayatri@123";
const IMG =
  "https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=1200&q=70";
const CERT = "https://res.cloudinary.com/demo/image/upload/sample.jpg";

const daysFromNow = (d) => {
  const x = new Date();
  x.setDate(x.getDate() + d);
  x.setHours(0, 0, 0, 0);
  return x;
};

async function wipe() {
  // Delete in FK-safe order.
  await prisma.$transaction([
    prisma.complaint.deleteMany(),
    prisma.review.deleteMany(),
    prisma.peakSighting.deleteMany(),
    prisma.booking.deleteMany(),
    prisma.listingView.deleteMany(),
    prisma.trustScore.deleteMany(),
    prisma.follower.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.activityLog.deleteMany(),
    prisma.message.deleteMany(),
    prisma.listing.deleteMany(),
    prisma.guide.deleteMany(),
    prisma.userPreference.deleteMany(),
    prisma.usageCounter.deleteMany(),
    prisma.traveller.deleteMany(),
    prisma.agent.deleteMany(),
  ]);
}

async function main() {
  console.log("Seeding Subhayatri demo data...");
  await wipe();
  const hash = await bcrypt.hash(PASSWORD, 12);

  // ── Agencies (5, verified) ──────────────────────────────
  const agencyDefs = [
    { companyName: "Himalaya Trails Pvt", location: "Kathmandu" },
    { companyName: "Annapurna Adventures", location: "Pokhara" },
    { companyName: "Everest Guides Nepal", location: "Namche" },
    { companyName: "Langtang Journeys", location: "Kathmandu" },
    { companyName: "Sagarmatha Expeditions", location: "Lukla" },
  ];
  const agencies = [];
  for (let i = 0; i < agencyDefs.length; i++) {
    const a = agencyDefs[i];
    const agent = await prisma.agent.create({
      data: {
        fullName: `${a.companyName} Owner`,
        email: i === 0 ? "agency@demo.com" : `agency${i + 1}@demo.com`,
        password: hash,
        location: a.location,
        phoneNo: `+977-98000000${i}`,
        companyName: a.companyName,
        bio: `${a.companyName} is a licensed Nepal travel partner based in ${a.location}.`,
        verified: true,
        role: "agent",
        verificationStatus: "approved",
      },
    });
    agencies.push(agent);
  }

  // ── Guides (12: mostly APPROVED, 1 PENDING, 1 expired→SUSPENDED) ──
  const guides = [];
  const guideNames = [
    "Pemba Sherpa", "Dawa Tamang", "Nima Gurung", "Mingma Sherpa",
    "Kami Rai", "Lhakpa Dolma", "Tenzing Bhote", "Phurba Sherpa",
    "Ang Dorje", "Sonam Lama", "Pasang Sherpa", "Chhiring Gurung",
  ];
  for (let i = 0; i < guideNames.length; i++) {
    const agent = agencies[i % agencies.length];
    let verificationStatus = "APPROVED";
    let certificateExpiry = daysFromNow(365);
    if (i === 10) verificationStatus = "PENDING";
    if (i === 11) {
      verificationStatus = "SUSPENDED";
      certificateExpiry = daysFromNow(-10); // expired
    }
    const g = await prisma.guide.create({
      data: {
        fullName: guideNames[i],
        email: i === 0 ? "guide@demo.com" : `guide${i + 1}@demo.com`,
        phoneNo: `+977-98111111${i}`,
        experienceYears: 3 + (i % 10),
        certificateImage: CERT,
        certificateExpiry,
        agentId: agent.id,
        companyName: agent.companyName,
        password: hash, // activated for demo
        role: "guide",
        verificationStatus,
        preferredLanguage: ["en", "ne", "zh"][i % 3],
      },
    });
    guides.push(g);
  }

  // ── Travellers ──────────────────────────────────────────
  const travellers = [];
  for (let i = 0; i < 6; i++) {
    const t = await prisma.traveller.create({
      data: {
        fullName: ["Aarav Sharma", "Sita Thapa", "John Carter", "Mei Lin", "Ram Bahadur", "Emma Stone"][i],
        email: i === 0 ? "traveller@demo.com" : `traveller${i + 1}@demo.com`,
        password: hash,
        contactNumber: `+977-98222222${i}`,
        role: "traveller",
      },
    });
    travellers.push(t);
  }

  // ── Listings (15 across types) ──────────────────────────
  const listingDefs = [
    { title: "Annapurna Base Camp Trek", type: "trekking", price: 65000, duration: 11, difficulty: "moderate", location: "Annapurna" },
    { title: "Everest Base Camp Trek", type: "trekking", price: 125000, duration: 14, difficulty: "hard", location: "Khumbu" },
    { title: "Langtang Valley Trek", type: "trekking", price: 48000, duration: 7, difficulty: "moderate", location: "Langtang" },
    { title: "Poon Hill Ghorepani Trek", type: "trekking", price: 32000, duration: 5, difficulty: "easy", location: "Annapurna" },
    { title: "Manaslu Circuit Trek", type: "trekking", price: 98000, duration: 14, difficulty: "hard", location: "Manaslu" },
    { title: "Mardi Himal Trek", type: "trekking", price: 38000, duration: 6, difficulty: "moderate", location: "Annapurna" },
    { title: "Pokhara Lakeside Hotel", type: "hotel", price: 6500, duration: 1, location: "Pokhara" },
    { title: "Kathmandu Heritage Stay", type: "hotel", price: 5500, duration: 1, location: "Kathmandu" },
    { title: "Namche Mountain Lodge", type: "hotel", price: 4500, duration: 1, location: "Namche" },
    { title: "Chitwan Jungle Resort", type: "hotel", price: 7200, duration: 1, location: "Chitwan" },
    { title: "Chitwan Safari Package", type: "travel", price: 28000, duration: 3, location: "Chitwan" },
    { title: "Kathmandu Valley Cultural Tour", type: "travel", price: 15000, duration: 2, location: "Kathmandu" },
    { title: "Lumbini Pilgrimage Tour", type: "travel", price: 18000, duration: 2, location: "Lumbini" },
    { title: "Upper Mustang Overland", type: "travel", price: 85000, duration: 9, location: "Mustang" },
    { title: "Gokyo Lakes Trek", type: "trekking", price: 115000, duration: 13, difficulty: "hard", location: "Khumbu" },
  ];
  const listings = [];
  for (let i = 0; i < listingDefs.length; i++) {
    const d = listingDefs[i];
    const agent = agencies[i % agencies.length];
    const l = await prisma.listing.create({
      data: {
        agentId: agent.id,
        companyName: agent.companyName,
        title: d.title,
        description: `${d.title} operated by ${agent.companyName}. Licensed guides, safe itinerary, best value.`,
        type: d.type,
        price: d.price,
        duration: d.duration,
        images: [IMG],
        difficulty: d.difficulty || null,
        bestSeasons: ["Spring", "Autumn"],
        location: d.location,
        isActive: true,
        avgRating: 0,
        reviewCount: 0,
      },
    });
    listings.push(l);
  }

  // ── Bookings (30 across states) + reviews on completed ───
  const bookingStatuses = [
    { status: "pending", tripStatus: "pending" },
    { status: "confirmed", tripStatus: "pending" },
    { status: "confirmed", tripStatus: "active" },
    { status: "confirmed", tripStatus: "completed" },
  ];
  const reviewMsgs = [
    "Well organised trek, our guide was knowledgeable and safety-focused.",
    "Great value and smooth booking. Lodges were clean and warm.",
    "Guide handled the altitude carefully and kept the pace comfortable.",
    "Beautiful route, honest pricing, would book again.",
    "Professional team from start to finish. Highly recommend.",
  ];
  let completedCount = 0;
  for (let i = 0; i < 30; i++) {
    const listing = listings[i % listings.length];
    const traveller = travellers[i % travellers.length];
    const agent = agencies.find((a) => a.id === listing.agentId);
    const st = bookingStatuses[i % bookingStatuses.length];
    const guide = guides.find(
      (g) => g.agentId === agent.id && g.verificationStatus === "APPROVED",
    );
    const start = daysFromNow(st.tripStatus === "completed" ? -30 - i : 10 + i);
    const booking = await prisma.booking.create({
      data: {
        listingId: listing.id,
        agentId: agent.id,
        travellerId: traveller.id,
        guideId:
          st.tripStatus !== "pending" && guide ? guide.id : null,
        guestName: traveller.fullName,
        guestEmail: traveller.email,
        bookingType: listing.type === "hotel" ? "room" : "package",
        startDate: start,
        endDate: daysFromNow(
          (st.tripStatus === "completed" ? -30 - i : 10 + i) + listing.duration,
        ),
        roomCount: 1 + (i % 3),
        totalAmount: Number(listing.price) * (1 + (i % 3)),
        companyName: agent.companyName,
        status: st.status,
        tripStatus: st.tripStatus,
        createdBy: "traveller",
        paymentStatus: st.tripStatus === "completed" ? "paid" : "pending",
        serialId: `BK${String(1000 + i)}`,
      },
    });

    // Approved review on ~70% of completed bookings.
    if (st.tripStatus === "completed") {
      completedCount++;
      if (completedCount % 10 !== 0) {
        await prisma.review.create({
          data: {
            listingId: listing.id,
            travellerId: traveller.id,
            bookingId: booking.id,
            customerName: traveller.fullName,
            rating: 4 + (i % 2),
            message: reviewMsgs[i % reviewMsgs.length],
            serviceType: booking.bookingType,
            companyName: agent.companyName,
            status: "approved",
          },
        });
      }
    }
  }

  // Refresh listing rating aggregates.
  for (const l of listings) {
    const revs = await prisma.review.findMany({
      where: { listingId: l.id, status: "approved" },
      select: { rating: true },
    });
    if (revs.length) {
      const avg = revs.reduce((a, r) => a + r.rating, 0) / revs.length;
      await prisma.listing.update({
        where: { id: l.id },
        data: { avgRating: Math.round(avg * 10) / 10, reviewCount: revs.length },
      });
    }
  }

  // ── Complaints (2) ──────────────────────────────────────
  const completedBookings = await prisma.booking.findMany({
    where: { tripStatus: "completed" },
    take: 2,
  });
  for (const b of completedBookings) {
    await prisma.complaint.create({
      data: {
        bookingId: b.id,
        travellerId: b.travellerId,
        agentId: b.agentId,
        reason: "Itinerary changed at short notice without clear communication.",
        status: "OPEN",
      },
    });
  }

  // ── Peak sightings for the demo traveller ───────────────
  await prisma.peakSighting.createMany({
    data: [
      { travellerId: travellers[0].id, peakName: "Machhapuchhre", heightM: 6993, seenFrom: "Pokhara", aiConfirmed: true, lat: 28.3, lon: 83.9 },
      { travellerId: travellers[0].id, peakName: "Annapurna South", heightM: 7219, seenFrom: "ABC", aiConfirmed: true, lat: 28.5, lon: 83.8 },
    ],
  });

  // ── Trust Scores ────────────────────────────────────────
  for (const a of agencies) await computeAndSave(a.id);

  console.log("\n✅ Seed complete.\n");
  console.log("Demo accounts (password for all):", PASSWORD);
  console.log("  Traveller : traveller@demo.com");
  console.log("  Agency    : agency@demo.com");
  console.log("  Guide     : guide@demo.com");
  console.log("  Admin     : set via ADMIN_EMAIL / ADMIN_PASS in .env");
  process.exit(0);
}

main().catch((e) => {
  console.error("Seed failed:", e);
  process.exit(1);
});
