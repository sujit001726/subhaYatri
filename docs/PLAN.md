# SubhaYatri build plan

## Stack
- **Client:** React 18 + Vite, React Router, GSAP + Lenis (landing only), Socket.io client. Installable as a PWA in sprint 6.
- **Server:** Node 22 + Express 5, `pg` (parameterised SQL only), bcrypt (12 rounds), JWT in an HttpOnly SameSite=Lax cookie, double-submit CSRF token, helmet, rate limiting, Socket.io.
- **Database:** PostgreSQL 17 in Docker on port 5434 (`docker compose up -d`). Migrations live in `server/db/migrations`, and `npm run seed` loads the starting data.

## Roles and dashboards
| Role | Signs up as | Approval | Dashboard |
|---|---|---|---|
| Traveller | self | none | trips, itineraries, payments, chat, live trek, reviews |
| Business (company) | self, choosing one or more services: Trekking, Tour Packages, Hotel | admin approves each service separately | only the approved modules: treks and guides, packages, properties and rooms; plus bookings, payouts, Trust Score; can request a new service later |
| Guide | self or invited by a company | licence OCR, then admin approval | assigned treks, check-ins, chat, licence status |
| Admin | seed only | none | stats, approval queues (agencies, guides, hotels, packages), payments to release, SOS alerts |

## Features and how they work
1. **Itinerary generator.** A rule engine builds a day-by-day plan from `trek_days` and adds:
   - permits from `trek_permits`, with fees by nationality group (foreign or SAARC)
   - the guide requirement
   - altitude checks: above 3,000 m, sleeping altitude may rise at most 500 m per night, with one rest day per 1,000 m gained (Wilderness Medical Society, 2024)

   If an `ANTHROPIC_API_KEY` is set, an AI model writes the day descriptions. It never sets prices or rules.
2. **Hybrid recommendations.** Final score = α × content score + (1 − α) × collaborative score.
   - Content score: cosine similarity on region, level, altitude, days, price and tags.
   - Collaborative score: item-based, using `interactions`.
   - α moves toward 1 for new users, so they mostly get content-based matches.
3. **Guide licence check.** The guide uploads a licence photo. `sharp` cleans the image, tesseract.js v7 reads it, and regular expressions pull out the licence number and expiry date. An admin approves or rejects every licence, so the OCR only helps. A daily job sets licences that have passed their expiry date to `expired`.
4. **Khalti payment held until trip ends.** Khalti ePayment sandbox (`dev.khalti.com/api/v2`).
   - Initiate the payment, then the server calls `lookup` to confirm it.
   - A payment counts as paid only when lookup returns `Completed` and `total_amount` matches the stored amount.
   - Status order: `initiated → paid_held → release_pending → released`, with branches for refunds and disputes.
   - Every status change is saved in `payment_events`. Payouts are released manually by an admin.
   - The interface says "held by platform until trip completion", never "escrow" (Nepal Rastra Bank rules).
5. **Trust Score (0–100).** A weighted mix of average rating, number of completed trips and the cancellation rate, using reviews from completed bookings only.
6. **Translated chat.** Real-time chat through Socket.io. Each message keeps the original text plus cached translations. Google Cloud Translation handles Nepali (`ne`) and Chinese (`zh-CN`); LibreTranslate cannot, because it has no Nepali. With no API key set, messages are shown untranslated.
7. **Live tracking and SOS.** GPS check-ins are queued on the phone while offline and sent later. Families follow a trek through a shareable token link. An SOS raises an alert on the admin dashboard and notifies the agency.
8. **Altitude and weather advisor.** Open-Meteo forecasts (free, no key) for each night's stop at its real `elevation`, cached for one hour. The advisor also warns about altitude gain.

## Sprints
1. **Done.** Database schema, server, sign-in with roles, seed data, landing page.
2. Client routing, sign-in and sign-up pages, dashboard layout, admin approval queues and stats.
3. Treks, packages and hotels pages, the itinerary generator and the weather advisor.
4. Bookings and the Khalti payment flow, payouts and the payment audit log.
5. Guide licence OCR and verification, reviews and Trust Score, recommendations.
6. Chat with translation, live tracking and SOS, PWA, and the security checklist.

## Research notes (verify again before the final report)
- **Guide rule:** foreigners must hire a licensed guide in national parks and conservation areas from 1 April 2023. Khumbu is an exception because the local municipality rejected the rule.
- **Permit fees in NPR (foreign / SAARC):**

  | Permit | Foreign | SAARC |
  |---|---|---|
  | ACAP | 3,000 | 1,000 |
  | MCAP | 3,000 | 1,000 |
  | Sagarmatha National Park | 3,000 + VAT | 1,500 + VAT |
  | Langtang National Park | 3,000 | 1,500 |
  | TIMS | 2,000 | 1,000 |

  Whether TIMS is still enforced in 2026 is unclear.
- **Restricted areas:**
  - Upper Mustang: NPR 6,750 per person per day since November 2025. The government sets it in US dollars; it is shown in NPR at NPR 135 per dollar. It used to be a flat fee for 10 days.
  - Manaslu, September–November: NPR 13,500 for the first week, then NPR 2,025 a day.
  - Manaslu, December–August: NPR 10,125 for the first week, then NPR 1,350 a day.
  - The site shows all money in NPR only.
- **Khalti sandbox test logins:** Khalti IDs 9800000000–9800000005, MPIN 1111, OTP 987654. Amounts are in paisa, with a minimum of 1,000 (Rs 10).
- **Open-Meteo:** free for non-commercial use, up to 10,000 calls a day. Data is CC-BY 4.0, so attribution is required.
