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

### 1. Install these once
- **Node.js 20 or newer** from https://nodejs.org (the LTS version). Check with `node -v`.
- **Docker Desktop** from https://www.docker.com/products/docker-desktop. Open it and wait until it says "Engine running".
- **Git** from https://git-scm.com.

### 2. Get the project and set it up
Open a terminal (on Windows: PowerShell or Git Bash) and run:

```bash
git clone https://github.com/sujit001726/subhaYatri.git
cd subhaYatri
npm run setup
```

`npm run setup` does everything in one go:
- installs the packages for the website and the API
- creates `server/.env` with a random secret
- starts PostgreSQL in Docker on port 5434
- creates the tables and loads the demo data

The first run takes a few minutes. It is finished when it prints "Setup complete".

### 3. Start the site
```bash
npm run dev
```

Open **http://localhost:5173**. Keep the terminal open while you use the site; press `Ctrl + C` to stop it.

Next time, only two things are needed: open Docker Desktop, then run `npm run dev` inside the project folder.

### 4. Sign in without typing a password
The sign-in page (http://localhost:5173/login) has a **Quick Demo Sign-In** section. One click signs you in as:

| Button | Account | What you can see |
|---|---|---|
| Admin | admin@subhayatri.test | approvals, users, payment release, SOS alerts |
| Trekker | traveller@subhayatri.test | trips, payments, itineraries, chat, live trek |
| Agency | company@subhayatri.test | treks, packages, hotels, bookings, payouts |
| Guide | guide@subhayatri.test | licence check, assigned treks, check-ins |

The buttons only appear when `DEMO_LOGIN=true` in `server/.env` (the default for local setup). They never work when `NODE_ENV=production`.
To sign in by email instead, the passwords are `ADMIN_PASSWORD` and `DEMO_PASSWORD` in `server/.env`.

### Reset the demo data
To wipe the database and load the demo data again:

```bash
npm run reset-db
```

### If something goes wrong
| Problem | Fix |
|---|---|
| `docker: command not found` or "cannot connect to the Docker daemon" | Open Docker Desktop and wait until it is running, then run `npm run setup` again. |
| "port 5434 is already allocated" | Another database uses that port. Stop it, or change `5434` in `docker-compose.yml` and in `DATABASE_URL` in `server/.env`. |
| "port 5173 / 4000 is already in use" | Close the other program using it. Or run on other ports: `PORT=4100` in `server/.env`, then start the website with `API_PORT=4100 npx vite --port 5175` inside `client/`. |
| The site opens but shows no treks | Run `npm run reset-db`. |
| The demo sign-in buttons are missing | Add `DEMO_LOGIN=true` to `server/.env` and restart `npm run dev`. |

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
