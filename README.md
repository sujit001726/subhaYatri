# SubhaYatri

SubhaYatri is a travel platform for Nepal, built as a final-year project. Travellers can plan and book three things:

- **Treks** with licence-verified guides
- **Tour packages** from registered agencies, such as Muktinath Yatra, Chitwan safaris and Lumbini pilgrimages
- **Hotels and lodges** from Pokhara to Namche Bazaar

Payment is a Khalti advance that the platform holds until the trip is complete. While trekking, travellers have live check-ins, a shareable family link and an SOS button.

All prices are in Nepali rupees (NPR).

## What is inside

| Feature | How it works |
|---|---|
| Itinerary generator | Builds a day-by-day plan from the trek database. Includes permits and fees by nationality (foreign, SAARC, Nepali), the licensed-guide rule, and altitude checks: above 3,000 m, sleeping altitude rises at most 500 m per night, with a rest day for every 1,000 m. |
| Altitude and weather advisor | Gets an Open-Meteo forecast for every night's stop at its real altitude, with a risk level and advice. |
| Hybrid recommendations | Combines content-based similarity with item-based collaborative filtering. New users get popular treks. |
| Guide licence check | The guide uploads a licence photo. OCR (tesseract.js) reads the number and expiry date, and an admin approves it. Expired licences are suspended automatically. |
| Khalti payment held until the trip ends | Khalti ePayment sandbox. The server confirms every payment with Khalti. The money stays "held" until the trip is completed, then an admin releases the payout (10% commission). Every status change is logged. |
| Trust Score | A score from 0 to 100, built from reviews that are only allowed after a completed booking. |
| Translated chat | Real-time chat (Socket.io) between travellers, companies and guides. Translation into English, Nepali and Chinese works when a Google Translate key is added. |
| Live tracking and SOS | GPS check-ins that sync later when there was no signal, a family tracking link with a map, and an SOS alert sent to admins and the company. |

### Accounts and dashboards
- **Traveller:** trips, payments, saved itineraries, messages, live trek, reviews.
- **Business (company):** at sign-up, the company chooses which services it runs: **Trekking**, **Tour Packages**, **Hotel** (one or more). An admin approves each service, and that unlocks its module: treks and guides, packages, or properties and rooms. The company dashboard also has bookings, payouts and its Trust Score.
- **Guide:** licence verification, assigned treks, check-ins.
- **Admin:** statistics, approval queues, users, payment release, SOS alerts.

## Tech stack
- **Website:** React 18 and Vite, React Router, GSAP and Lenis for animation and smooth scrolling, Leaflet maps.
- **API:** Node.js 22 and Express 5, Socket.io, tesseract.js and sharp for OCR.
- **Database:** PostgreSQL 17, running in Docker.
- **Security:**
  - Passwords hashed with bcrypt.
  - Sessions in HttpOnly cookies, plus a CSRF token on every form.
  - Parameterised SQL only.
  - Role and ownership checks on every route.
  - Rate-limited sign-in.

## Run it on your computer

You need **Node.js 20 or newer** and **Docker Desktop** (running).

```bash
git clone https://github.com/sujit001726/subhaYatri.git
cd subhaYatri
npm run setup   # installs packages, starts PostgreSQL, creates tables, loads demo data
npm run dev     # starts the API (port 4000) and the website (port 5173)
```

Open **http://localhost:5173**.

`npm run setup` loads the demo data, so the site is never empty: treks with day-by-day plans, packages, hotels with rooms, bookings, payments and reviews.

To wipe the database and load the demo data again:

```bash
npm run reset-db
```

### Demo accounts (local use only)

| Role | Email | Password |
|---|---|---|
| Admin | admin@subhayatri.test | Admin@12345 |
| Company (all three services) | company@subhayatri.test | Demo@12345 |
| Guide | guide@subhayatri.test | Demo@12345 |
| Traveller | traveller@subhayatri.test | Demo@12345 |

### Test payments
With no Khalti key in `server/.env`, payments run in **test mode** with a built-in test screen.

To use the real Khalti sandbox:
1. Get a test secret key from https://test-admin.khalti.com.
2. Put it in `KHALTI_SECRET_KEY`.
3. Pay with test Khalti ID `9800000000`, MPIN `1111` and OTP `987654`.

### Optional keys (`server/.env`)
- `GOOGLE_TRANSLATE_API_KEY`: turns on chat translation.
- `ANTHROPIC_API_KEY`: writes richer day descriptions for itineraries.

Everything works without these keys.

## Project structure

```
client/                React website
  src/pages/           public pages (treks, packages, hotels, planner, sign-in, tracking, payment)
  src/dashboard/       dashboards for every role
  src/components/      home page sections and shared parts
  src/lib/             API helper, signed-in user, SEO helper
server/                Express API
  src/routes/          catalogue, companies, bookings, payments, reviews, admin, notifications
  src/features/        itinerary, weather, recommendations, licence OCR, chat, tracking, SOS
  src/services/        payment state machine, Trust Score, notifications
  db/migrations/       database schema (SQL)
  db/seed.js           demo data
docs/                  build plan, API contract, research notes
docker-compose.yml     PostgreSQL for local development
```

## Notes
- The permit fees and the guide rule come from the Department of National Parks and Wildlife Conservation (DNPWC) and the Nepal Tourism Board (NTB), as of late 2025. They are listed in `docs/PLAN.md`; check them again before a real launch.
- Weather data comes from [Open-Meteo.com](https://open-meteo.com) (CC BY 4.0).
- Photos are from Unsplash. The credits are in `client/public/images/CREDITS.txt`.
