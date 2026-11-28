// Seed trek routes, stops and permit rules (STEP 9).
// Permit fees are per nationality band (NEPALI | SAARC | FOREIGN).
// Route.permitIds stores permit NAMES; the generator looks them up by name +
// nationality so fees are always recomputed on the server.
require("dotenv").config();
const prisma = require("../config/prisma");

// permit name -> { NEPALI, SAARC, FOREIGN, guideRequired }
const PERMITS = {
  TIMS: { NEPALI: 0, SAARC: 600, FOREIGN: 2000, guideRequired: false },
  ACAP: { NEPALI: 100, SAARC: 1000, FOREIGN: 3000, guideRequired: false },
  "Sagarmatha National Park": { NEPALI: 100, SAARC: 1500, FOREIGN: 3000, guideRequired: false },
  "Langtang National Park": { NEPALI: 100, SAARC: 1500, FOREIGN: 3000, guideRequired: false },
  "Khumbu Rural Municipality": { NEPALI: 0, SAARC: 2000, FOREIGN: 2000, guideRequired: false },
  "Manaslu Restricted Area": { NEPALI: 1000, SAARC: 7000, FOREIGN: 14000, guideRequired: true },
  "Manaslu Conservation Area": { NEPALI: 100, SAARC: 1000, FOREIGN: 3000, guideRequired: false },
};

const ROUTES = [
  {
    name: "Annapurna Base Camp Trek",
    region: "Annapurna",
    minDays: 7, maxDays: 11, difficulty: "moderate",
    bestSeasons: ["Spring", "Autumn"],
    permitIds: ["TIMS", "ACAP"],
    summary: "Classic trek to the Annapurna sanctuary at 4,130 m.",
    stops: [
      ["Nayapul", 1070, 1070], ["Ghandruk", 1940, 1940], ["Chhomrong", 2170, 2170],
      ["Bamboo", 2310, 2310], ["Deurali", 3200, 3200], ["Machhapuchhre BC", 3700, 3700],
      ["Annapurna Base Camp", 4130, 4130], ["Bamboo", 2310, 2310], ["Jhinu Danda", 1760, 1760],
    ],
  },
  {
    name: "Everest Base Camp Trek",
    region: "Khumbu",
    minDays: 12, maxDays: 14, difficulty: "hard",
    bestSeasons: ["Spring", "Autumn"],
    permitIds: ["Sagarmatha National Park", "Khumbu Rural Municipality"],
    summary: "The iconic trek to Everest Base Camp at 5,364 m.",
    stops: [
      ["Lukla", 2860, 2860], ["Phakding", 2610, 2610], ["Namche Bazaar", 3440, 3440],
      ["Namche (acclimatise)", 3440, 3440], ["Tengboche", 3860, 3860], ["Dingboche", 4410, 4410],
      ["Dingboche (acclimatise)", 4410, 4410], ["Lobuche", 4940, 4940], ["Gorak Shep", 5164, 5164],
      ["Everest Base Camp", 5364, 5164], ["Pheriche", 4240, 4240], ["Namche Bazaar", 3440, 3440],
      ["Lukla", 2860, 2860],
    ],
  },
  {
    name: "Langtang Valley Trek",
    region: "Langtang",
    minDays: 7, maxDays: 10, difficulty: "moderate",
    bestSeasons: ["Spring", "Autumn"],
    permitIds: ["TIMS", "Langtang National Park"],
    summary: "Scenic valley trek to Kyanjin Gompa at 3,870 m.",
    stops: [
      ["Syabrubesi", 1550, 1550], ["Lama Hotel", 2480, 2480], ["Langtang Village", 3430, 3430],
      ["Kyanjin Gompa", 3870, 3870], ["Kyanjin Ri", 4300, 3870], ["Lama Hotel", 2480, 2480],
      ["Syabrubesi", 1550, 1550],
    ],
  },
  {
    name: "Poon Hill Ghorepani Trek",
    region: "Annapurna",
    minDays: 4, maxDays: 5, difficulty: "easy",
    bestSeasons: ["Spring", "Autumn", "Winter"],
    permitIds: ["TIMS", "ACAP"],
    summary: "Short, scenic trek with a famous sunrise from Poon Hill (3,210 m).",
    stops: [
      ["Nayapul", 1070, 1070], ["Tikhedhunga", 1540, 1540], ["Ghorepani", 2860, 2860],
      ["Poon Hill / Tadapani", 3210, 2630], ["Ghandruk", 1940, 1940],
    ],
  },
  {
    name: "Manaslu Circuit Trek",
    region: "Manaslu",
    minDays: 12, maxDays: 16, difficulty: "hard",
    bestSeasons: ["Spring", "Autumn"],
    permitIds: ["Manaslu Restricted Area", "Manaslu Conservation Area", "ACAP"],
    summary: "Remote circuit over the Larke Pass (5,106 m). Licensed guide required.",
    stops: [
      ["Soti Khola", 700, 700], ["Machha Khola", 900, 900], ["Jagat", 1340, 1340],
      ["Deng", 1860, 1860], ["Namrung", 2630, 2630], ["Samagaon", 3530, 3530],
      ["Samagaon (acclimatise)", 3530, 3530], ["Samdo", 3875, 3875], ["Dharamsala", 4460, 4460],
      ["Larke Pass / Bimthang", 5106, 3720], ["Dharapani", 1860, 1860],
    ],
  },
];

async function main() {
  console.log("Seeding routes, stops and permit rules...");
  await prisma.routeStop.deleteMany();
  await prisma.route.deleteMany();
  await prisma.permitRule.deleteMany();

  for (const [name, p] of Object.entries(PERMITS)) {
    for (const band of ["NEPALI", "SAARC", "FOREIGN"]) {
      await prisma.permitRule.create({
        data: { name, appliesTo: band, feeNpr: p[band], guideRequired: p.guideRequired },
      });
    }
  }

  for (const r of ROUTES) {
    const route = await prisma.route.create({
      data: {
        name: r.name, region: r.region, minDays: r.minDays, maxDays: r.maxDays,
        difficulty: r.difficulty, bestSeasons: r.bestSeasons, permitIds: r.permitIds,
        summary: r.summary,
      },
    });
    await prisma.routeStop.createMany({
      data: r.stops.map((s, i) => ({
        routeId: route.id, order: i + 1, name: s[0], altitudeM: s[1], sleepAltitudeM: s[2],
      })),
    });
  }

  const [routes, permits] = await Promise.all([
    prisma.route.count(),
    prisma.permitRule.count(),
  ]);
  console.log(`✅ Seeded ${routes} routes and ${permits} permit rows.`);
  process.exit(0);
}

main().catch((e) => {
  console.error("seedRoutes failed:", e);
  process.exit(1);
});
