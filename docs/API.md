# SubhaYatri API contract

Every endpoint below sits under `/api`, and every request and response is JSON.

**Money**
- All amounts are NPR. They are stored and sent as integer **paisa**: Rs 1,000 = 100000.
- The front end shows them as `Rs 1,35,000`, using Nepali digit grouping through `toLocaleString('en-IN')`.

**Errors**
- An error comes back as `{ error: "Friendly message", fields?: { fieldName: "message" } }`.
- Status codes: 400 for invalid input, 401 when not signed in, 403 when the role is wrong, 404 when not found, 409 for a conflict.

**Authentication and CSRF**
- The session is an HttpOnly cookie.
- Requests that change data (POST, PUT, PATCH, DELETE) must send an `x-csrf-token` header copied from the `sy_csrf` cookie. `client/src/lib/api.js` does this for you.

**Roles**
- `traveller`, `business`, `guide` and `admin`.
- A business has `services`, each with a status: `[{ service: 'trekking' | 'tours' | 'hotel', status: 'pending' | 'approved' | 'rejected' }]`.
- A service unlocks its dashboard module only when its status is `approved`.

## Auth (done)
- `POST /auth/register`. Fields:
  - All roles: `{ role, fullName, email, password, phone?, country? }`.
  - Business also: `{ companyName, registrationNo, panNo?, address?, services: ['trekking','tours','hotel'] }`.
- `POST /auth/login` with `{ email, password }`. `POST /auth/logout`.
- `GET /auth/me` returns `{ user: { id, role, fullName, email, status, company?: { id, name, services:[{service,status}] }, guide?: { id, verificationStatus } } | null }`.

## Public catalogue
- `GET /treks?region=&level=&maxDays=&maxPrice=&q=` returns `{ treks: [{ id, slug, name, region, days, maxAltitude, level, pricePaisa, image, tags, requiresGuide }] }`.
- `GET /treks/:slug` returns `{ trek: {...}, days: [{ dayNo, place, sleepAltitude, description }], permits: [{ name, feeForeignerNpr, feeSaarcNpr, feeNprPerDay, notes }], offers: [{ companyId, companyName, pricePaisa, trustScore }] }`.
- `GET /packages?type=&q=` returns `{ packages: [{ id, name, type, days, nights, route, includes, pricePaisa, image, companyName, trustScore }] }`. Only `approved` packages are listed.
- `GET /packages/:id` returns `{ package, company }`.
- `GET /hotels?town=&q=` returns `{ hotels: [{ id, name, type, town, district, altitude, features, pricePaisa (lowest room), image, rating, reviewCount }] }`.
- `GET /hotels/:id` returns `{ hotel, rooms: [{ id, name, capacity, quantity, pricePaisa, features }], reviews }`.
- `GET /search/suggest?q=` returns `{ results: [{ kind: 'Trek' | 'Package' | 'Hotel', id, slug?, name, meta, image }] }`.

## Planning features
- `POST /itinerary` with `{ trekSlug, startDate, days?, nationality: 'foreign' | 'saarc' | 'nepali', travellers }` returns:
  ```
  { plan: {
      days: [{ dayNo, place, sleepAltitude, gain, warning? }],
      permits: [{ name, feeNpr }],
      permitTotalNpr,
      guideRequired, guideNote,
      costBreakdown: { trekPaisa, permitsPaisa, totalPaisa },
      altitudeWarnings: [string]
  } }
  ```
  If the user is signed in, the plan is saved. `GET /itinerary/mine` lists saved plans.
- `GET /weather/:trekSlug` returns `{ days: [{ place, altitude, date, tempMax, tempMin, snowfall, precipitation, wind, code, risk: 'low' | 'medium' | 'high', advice }] }` from Open-Meteo, cached for one hour.
- `GET /recommendations` returns `{ treks: [...trek, score, reason] }`. Results are hybrid when signed in and popular otherwise. `POST /interactions` with `{ trekId, kind }`.

## Bookings and payments
- `POST /bookings` (traveller) with `{ type: 'trek' | 'package' | 'hotel', trekId?, companyId?, packageId?, hotelId?, roomId?, startDate, endDate, travellers, notes? }`. The server works out the total and sets the advance to 30% of it.
- `GET /bookings/mine`:
  - a traveller sees their own bookings
  - a business sees bookings for its company
  - a guide sees the bookings assigned to them
- `PATCH /bookings/:id/status` with `{ status }`. Allowed changes depend on the role:
  - business: requested → accepted or rejected, paid → in_progress
  - business or guide: in_progress → completed
  - traveller: requested → cancelled
- `PATCH /bookings/:id/guide` (business) with `{ guideId }`.
- `POST /payments/khalti/initiate` with `{ bookingId }` returns `{ paymentUrl, pidx }`. If `KHALTI_SECRET_KEY` is empty, the server uses **sandbox mock mode**: it returns a local `/payment/mock?pidx=` URL, and that page calls `POST /payments/mock/complete`.
- `GET /payments/khalti/verify?pidx=` runs a server-side lookup and moves the payment to `paid_held`.
- `GET /payments/mine`. Admin: `GET /admin/payments?status=` and `POST /admin/payments/:id/release`, which moves `paid_held` or `release_pending` to `released` and creates the payout.

## Business modules (only with the service approved)
- **trekking:**
  - `GET/POST/PATCH/DELETE /company/treks`: offer a trek at your own price, `{ trekId, pricePaisa, groupSizeMax, isActive }`.
  - `GET /company/guides`, `POST /company/guides/invite` with `{ email }`.
- **tours:** `GET/POST/PATCH/DELETE /company/packages`. New packages start as `pending` and need admin approval.
- **hotel:** `GET/POST/PATCH /company/hotels` and `GET/POST/PATCH/DELETE /company/hotels/:id/rooms`.
- `POST /company/services` with `{ service }` asks for a new service. It waits in the admin queue.
- `GET /company/stats` returns `{ bookings, revenuePaisa, heldPaisa, trustScore, rating, upcoming }`.

## Guides
- `POST /guide/licence` (multipart, field `licence`) returns `{ ocr: { licenceNo?, expiry?, name?, rawText }, status: 'pending' }`. The server uses tesseract.js and `sharp`.
- `PATCH /guide/profile` with `{ languages, experienceYears, bio }`. `GET /guide/me`.

## Reviews and Trust Score
- `POST /reviews` with `{ bookingId, rating, comment }`. The booking must be `completed` and belong to the author.
- `GET /trust/:targetType/:targetId` returns `{ score (0–100), rating, reviewCount, completedTrips, cancellationRate }`.

## Chat (Socket.io at `/socket.io`, authenticated by cookie)
- REST:
  - `GET /conversations` and `GET /conversations/:id/messages`
  - `POST /conversations` with `{ partnerUserId, bookingId? }`
- Socket:
  - Client sends `join` with `{ conversationId }`, then `message` with `{ conversationId, body, language }`.
  - Server sends `message` with `{ id, senderId, body, language, translations, createdAt }`.
- Translation uses Google Translate when `GOOGLE_TRANSLATE_API_KEY` is set. Otherwise `translations` is `{}`.

## Live tracking and safety
- `POST /tracking/checkins` with `{ bookingId, latitude, longitude, altitude?, note?, recordedAt }`. It also accepts an array, so the phone can sync check-ins it queued while offline.
- `GET /tracking/:bookingId` returns `{ checkins, sos }`. `POST /tracking/:bookingId/share` returns `{ url }`. `GET /tracking/public/:token` lets family follow without signing in.
- `POST /sos` with `{ bookingId?, latitude?, longitude?, message? }`. Admin: `GET /admin/sos` and `PATCH /admin/sos/:id` with `{ status }`.

## Admin
- `GET /admin/stats` returns `{ users, companies, pendingApprovals, bookings, revenuePaisa, heldPaisa, openSos, bookingsByMonth: [{ month, count }] }`.
- Approvals:
  - `GET /admin/approvals` returns `{ services: [...], guides: [...], packages: [...], hotels: [...] }`.
  - `PATCH /admin/services/:companyId/:service` with `{ status, note? }`.
  - `PATCH /admin/guides/:id` with `{ status, reason? }`.
  - `PATCH /admin/packages/:id` and `PATCH /admin/hotels/:id` with `{ status }`.
- `GET /admin/users?role=&q=`, `PATCH /admin/users/:id` with `{ status }`.

## Notifications
- `GET /notifications`, `PATCH /notifications/:id/read`.
