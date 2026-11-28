# Subhayatri — Nepal's Premier Travel Platform

A full-stack travel booking and management platform built for Nepal's tourism industry. Connects verified travel agents with travellers through a modern, AI-powered interface.

---

## Tech Stack

| Layer    | Technology                                                        |
| -------- | ----------------------------------------------------------------- |
| Frontend | React 18, Vite, Tailwind CSS, Framer Motion, react-helmet-async   |
| Backend  | Node.js, Express.js                                               |
| Database | PostgreSQL with Prisma ORM                                        |
| Auth     | JWT (HTTP-only cookies), Google OAuth 2.0, OTP email verification |
| AI       | Google Gemini API (AI trip planner)                               |
| Email    | Nodemailer (Gmail SMTP) + Resend API                              |
| Deploy   | Vercel (frontend) · Render (backend)                              |

---

## Project Structure

```
subhayatri/
├── client/                      # React frontend (Vite)
│   └── src/
│       ├── components/          # Shared UI (Navbar, Footer, AuthModal, etc.)
│       ├── pages/               # Static pages (PlanPage, ContactUs, etc.)
│       ├── explore/             # Explore listings & agent profiles
│       ├── dashboard/           # Agent dashboard
│       ├── dashboard_traveller/ # Traveller dashboard
│       └── dashboard_super/     # Super admin dashboard
└── server/                      # Express backend
    ├── config/                  # DB connection (Prisma client)
    ├── controllers/             # Route logic (auth, etc.)
    ├── middleware/              # JWT auth middleware
    ├── prisma/                  # schema.prisma + prisma.config.ts
    ├── routes/                  # API route groups
    └── services/                # OTP service, guide license watcher
```

---

## Key Features

- Verified travel agent registration with company details and document upload
- Traveller registration via email + OTP or Google OAuth
- AI-powered trip planner (Gemini API) with rate limiting
- Smart preference-based listing recommendations (session + booking history signals)
- Real-time booking management for agents
- Trip progress tracker for travellers
- In-platform messaging between travellers and agents
- Review and rating system
- Guide license expiry monitoring (automated background service)
- Super admin dashboard for platform oversight
- SEO-optimised pages with per-route meta tags and sitemap

---

## Database Models

| Model            | Description                                    |
| ---------------- | ---------------------------------------------- |
| `Agent`          | Travel agency accounts                         |
| `Traveller`      | Traveller accounts (email or Google OAuth)     |
| `Listing`        | Packages, treks, hotels listed by agents       |
| `Booking`        | Booking records linking travellers + listings  |
| `Review`         | Ratings and reviews on listings                |
| `Guide`          | Licensed guides attached to agents             |
| `Message`        | In-platform messages                           |
| `Notification`   | System notifications                           |
| `ActivityLog`    | Agent activity audit trail                     |
| `Follower`       | Traveller follows agent                        |
| `ListingView`    | View tracking for recommendation engine        |
| `UserPreference` | Cached preference profiles for personalisation |

---

## API Routes

| Prefix           | File                   | Description                                      |
| ---------------- | ---------------------- | ------------------------------------------------ |
| `/api/auth`      | `routes/auth.js`       | Login, register, OTP, password reset, verify     |
| `/api/auth`      | `routes/googleAuth.js` | Google OAuth flow                                |
| `/api/dashboard` | `routes/dashboard.js`  | Agent + traveller dashboard data                 |
| `/api/public`    | `routes/public.js`     | Public listings, agent profiles, recommendations |
| `/api/agent`     | `routes/agent.js`      | Agent-specific actions                           |
| `/api/plan`      | `routes/plan.js`       | AI trip planner (Gemini)                         |

---

## Getting Started

### Prerequisites

- Node.js v18+
- PostgreSQL 14+
- A Gmail account with App Password enabled
- Google Cloud project with OAuth 2.0 credentials
- Google Gemini API key

### 1. Clone the repository

```bash
git clone https://github.com/sujit001726/subhaYatri.git
cd subhaYatri
```

### 2. Setup the backend

```bash
cd subhayatri/server
npm install
cp .env.example .env
# Fill in your values — see Environment Variables section below
node index.js
```

The server auto-creates the PostgreSQL database if it doesn't exist yet.

### 3. Setup the frontend

```bash
cd subhayatri/client
npm install
npm run dev
```

Frontend runs on `http://localhost:5174`, backend on `http://localhost:5000`.

---

## Environment Variables

Copy `subhayatri/server/.env.example` to `subhayatri/server/.env` and fill in all values.

| Variable               | Description                                                                |
| ---------------------- | -------------------------------------------------------------------------- |
| `PORT`                 | Server port (default `5000`)                                               |
| `NODE_ENV`             | `development` or `production`                                              |
| `DB_NAME`              | PostgreSQL database name                                                   |
| `DB_USER`              | PostgreSQL user                                                            |
| `DB_PASS`              | PostgreSQL password                                                        |
| `DB_HOST`              | PostgreSQL host (e.g. `localhost`)                                         |
| `DB_PORT`              | PostgreSQL port (default `5432`)                                           |
| `JWT_SECRET`           | Secret key for signing JWTs                                                |
| `ADMIN_EMAIL`          | Super admin login email                                                    |
| `ADMIN_PASS`           | Super admin login password                                                 |
| `GEMINI_API_KEY`       | Google Gemini API key for AI trip planner                                  |
| `SMTP_EMAIL`           | Gmail address for sending OTP emails                                       |
| `SMTP_PASS`            | Gmail App Password (not your account password)                             |
| `GOOGLE_CLIENT_ID`     | Google OAuth client ID                                                     |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret                                                 |
| `GOOGLE_CALLBACK_URL`  | OAuth callback URL (e.g. `http://localhost:5000/api/auth/google/callback`) |
| `CLIENT_URL`           | Frontend URL for OAuth redirect (e.g. `http://localhost:5174`)             |

For the frontend, set `VITE_API_URL` in `subhayatri/client/.env`:

```
VITE_API_URL=http://localhost:5000
```

**Never commit your `.env` files.** Both are listed in `.gitignore`.

---

## Demo accounts

Run the seed first: `cd subhayatri/server && npm run seed`
(passwords come from `SEED_PASSWORD`, default `Subhayatri@123`).

| Role       | Email                | Password (seed default) |
| ---------- | -------------------- | ----------------------- |
| Traveller  | traveller@demo.com   | Subhayatri@123          |
| Agency     | agency@demo.com      | Subhayatri@123          |
| Guide      | guide@demo.com       | Subhayatri@123          |
| Superadmin | `ADMIN_EMAIL` in .env | `ADMIN_PASS` in .env    |

The seed creates 5 verified agencies, 12 guides (one pending, one suspended/expired),
15 listings, 30 bookings across all states, verified reviews, complaints, peak
sightings and Trust Scores.

## Running locally

```bash
# Backend
cd subhayatri/server
cp .env.example .env            # fill DATABASE_URL and keys
npm install
npx prisma migrate deploy        # apply migrations (never db push)
npm run seed                     # demo data (optional)
npm start                        # http://localhost:5000

# Frontend
cd subhayatri/client
echo "VITE_API_URL=http://localhost:5000" > .env
npm install
npm run dev                      # http://localhost:5174
```

## Known limitations

- Licence verification is manual by admins (no public licence API exists in Nepal);
  OCR (planned) assists but cannot catch expert forgeries.
- Khalti payments run in test/sandbox mode and need `KHALTI_SECRET_KEY`.
- Google OAuth, the Gemini AI planner, email OTP (Resend) and Cloudinary uploads
  each need their own API keys; features degrade gracefully when a key is absent.
- SOS and trek tracking depend on the traveller having some mobile signal.
- Some advanced features are in progress — see the project status below.

## Project status (feature build)

| Area | Status |
| ---- | ------ |
| Rebrand to Subhayatri, foundations, migrations, shared API client | Done |
| Guide role: login/activation, dashboard, role-based routing | Done |
| Design system: Anek fonts, tokens, icons, states, a11y, bottom tab bar | Done |
| Trust Score + complaints + AI review summary | Done (AI needs Gemini key) |
| PeakScan: sightings model/API + Scan page | Minimal (no camera ML) |
| Realistic demo seed + demo accounts | Done |
| OCR licence verification (tesseract) | Planned |
| Khalti escrow payments | Planned |
| Socket.io chat + translation | Planned |
| DB-driven itinerary generator | Planned |
| Hybrid recommendations + cold-start quiz | Planned |
| Altitude safety advisor + weather | Planned |
| GPS check-ins + SOS + family share link | Planned |
