# SeatGo — Complete Implementation & Integration Status Report

**Report Date:** 2026-12-30  
**Repository:** `d:\SeatGo`  
**Current Branch:** `main` (`72c4a4a`, up to date with `origin/main`)  
**Uncommitted Work:** Yes — Goods Transport backend + driver onboarding frontend (details in Section 18 & 20)  
**Production Atlas / Deployment:** Not touched during this audit.

### Status Legend
- **COMPLETED** — implemented and verified via automated checks/tests.
- **PARTIALLY COMPLETED** — implemented on one side or missing sub-features/tests.
- **UI ONLY** — frontend exists without real backend integration.
- **API ONLY** — backend API exists and is tested, but frontend UI is not yet built.
- **NOT STARTED** — schema only or not yet created.
- **BLOCKED** — cannot be verified/completed due to external dependency or missing config.

---

## 1. Backend Architecture & Completed Modules

Layered Express 5 + TypeScript + Mongoose 9 architecture:
`routes/` → `middleware/` (`auth`, `rateLimit`, `validate`, `notFound`, `errorHandler`) → `validators/` (Zod 4) → `controllers/` → `services/` → `models/` → `sockets/` (Socket.IO 4).

| Module | Backend API | Frontend UI | API Integration | E2E Browser Verified | Status |
| --- | --- | --- | --- | --- | --- |
| Health Check (`/api/health`) | Completed | Completed | Completed | Not re-run this session | **COMPLETED** |
| Auth & Sessions (`/api/auth`) | Completed | Completed | Completed | Not re-run this session | **COMPLETED** |
| User & Passenger Profile (`/api/users`) | Completed | Completed | Completed | Not re-run this session | **COMPLETED** |
| Rides Search, Details & Publish (`/api/rides`, `/api/driver/rides`) | Completed | Completed | Completed | Not re-run this session | **COMPLETED** |
| Ride Bookings (`/api/bookings`, `/api/driver/requests`) | Completed | Completed | Completed | Not re-run this session | **COMPLETED** |
| Reviews (`/api/bookings/:code/review`, `/api/drivers/:id/reviews`) | Completed | Driver view only | Partial | Not verified | **PARTIALLY COMPLETED** |
| Notifications (`/api/notifications`) | Completed | Completed | Completed | Not re-run this session | **COMPLETED** |
| Driver Verification & Documents (`/api/driver/documents`, `/verification`) | Completed | Completed | Completed | Not re-run this session | **COMPLETED** |
| Cloudinary Uploads (`/api/uploads`) | Completed | Completed | Completed | Live API verified previously; browser E2E not re-run | **COMPLETED** |
| Live Driver GPS Tracking (Socket.IO) | Completed | Completed | Completed | Socket.IO test passes; live mobile GPS not verified | **COMPLETED** |
| Admin Panel — Rides/Users/Drivers (`/api/admin`) | Completed | Completed | Completed | Not re-run this session | **COMPLETED** |
| Admin PIN Unlock (`/api/auth/admin-pin`) | Completed | Completed | Completed | Not verified (requires `SUPERADMIN_PIN` env var) | **PARTIALLY COMPLETED** |
| Goods Provider Registration & Vehicles (`/api/driver/goods/*`) | Completed | Completed | Completed | Vitest UI tests pass (mocked API); live browser E2E not run | **COMPLETED** |
| Goods Customer Booking, Estimates & Quotes (`/api/goods/*`) | Completed | Not started | Not started | Not verified | **API ONLY** |
| Goods Driver Requests, Quotes & Delivery Jobs (`/api/driver/goods/requests`, `/jobs`) | Completed | Not started | Not started | Not verified | **API ONLY** |
| Goods Admin Management & Complaints (`/api/admin/goods/*`) | Completed | Not started | Not started | Not verified | **API ONLY** |
| Payments (`Payment` model) | Not started | Not started | Not started | N/A | **NOT STARTED** |
| Ride Complaints (`Complaint.booking`) | Not started | Not started | Not started | N/A | **NOT STARTED** |

> **Note on "End-to-End functionality verified":** Automated backend tests run against an isolated local `MongoMemoryReplSet` with `supertest` and WebSocket clients. Client tests run in `jsdom` with Vitest. Passing backend tests does **not** prove browser rendering or Render/Vercel cross-domain behavior.

---

## 2. Database Models & Relationships (19 Registered Models)

All models are registered in `server/src/models/index.ts` so indexes build at startup:

| Model | Purpose | Key Relationships / Indexes |
| --- | --- | --- |
| `User` | Core identity, roles (`passenger`, `driver`, `admin`), status | Unique `phone`, optional unique `email`, `roles` index |
| `Session` | Rotating hashed refresh tokens | Ref `User` |
| `PassengerProfile` | Language, saved locations, notification settings | Unique ref `User` |
| `DriverProfile` | Licence, verification status, rating, `currentLocation` (GeoJSON), `currentLocationUpdatedAt` | Unique ref `User`, `2dsphere` index, unique partial `licence.number` |
| `Vehicle` | Taxi vehicles, capacity, `isApproved` | Ref `User` (`driver`), unique `{ driver, registration }` |
| `DriverDocument` | Taxi & goods verification papers (`file` ref `StoredFile`) | Ref `User`, `Vehicle`/`GoodsVehicle`, `StoredFile` |
| `StoredFile` | Cloudinary asset metadata, visibility, `retainUntil` | Unique `publicId`, retention index `{ visibility, status, retainUntil }` |
| `Ride` | Scheduled/active/completed/cancelled taxi rides | Ref `User` (`driver`), `Vehicle`, geospatial origin/destination |
| `Booking` | Taxi seat bookings (`SGXXXXXX`), fare snapshot | Ref `Ride`, `User` (`passenger`, `driver`) |
| `Review` | Passenger reviews of completed rides | Ref `Booking`, `User` |
| `Notification` | User notifications (`read`, `kind`, `link`) | Ref `User` |
| `AuditLog` | Append-only admin action log (rides + goods actions) | Ref `User` (`admin`), `createdAt: -1` |
| `Complaint` | Goods complaints (ride complaints deferred to support phase) | Ref `User`, `Booking`, `GoodsBooking`, unique partial `one_open_goods_complaint` |
| `Payment` | **Schema only** (not wired) | Unique ref `Booking` |
| `GoodsVehicleCategory` | Admin-managed goods vehicle categories, pricing & load limits | Unique `key` |
| `GoodsProviderProfile` | Goods driver profile, operating districts, verification, suspension | Unique ref `User` |
| `GoodsVehicle` | Goods transport vehicles, category snapshot, `isApproved` | Ref `User`, `GoodsVehicleCategory` |
| `GoodsBooking` | Goods bookings (`GTXXXXXX`), status history, previous assignments, proof, hidden `deliveryCode` | Ref `User`, `GoodsVehicle`, `StoredFile` (goods/proof photos) |
| `GoodsQuote` | Driver quotes for quote-mode goods bookings | Ref `GoodsBooking`, `User`, `GoodsVehicle`, unique partial `one_active_quote` |

---

## 3. API Endpoints Implemented

All paths are mounted under `/api` in `server/src/routes/index.ts`.

### General & Ride Platform
- **Health:** `GET /health`
- **Auth (`/auth`):** `POST /register/passenger`, `/register/driver`, `/login`, `/admin-pin`, `/refresh`, `/logout`, `/password`
- **Users (`/users`):** `GET/PATCH /me`, `GET/PATCH /me/passenger`, `POST /me/driver`
- **Public Rides & Drivers:** `GET /rides/search`, `/rides/nearby`, `/rides/:id`, `/drivers/:id/reviews`
- **Bookings (`/bookings`):** `GET/POST /`, `GET /:code`, `POST /:code/cancel`, `POST /:code/review`
- **Notifications (`/notifications`):** `GET /`, `POST /read`
- **Uploads (`/uploads`):** `POST /sign`, `POST /finalize`, `GET /`, `GET /:id/download`, `DELETE /:id`
- **Taxi Driver (`/driver`):** `GET/PATCH /profile`, `GET/POST /vehicles`, `PUT/DELETE /vehicles/:id`, `GET/POST /documents`, `GET /documents/:id/download`, `POST /verification`, `GET/POST /rides`, `GET/PUT /rides/:id`, `POST /rides/:id/start|complete|cancel`, `GET /requests`, `POST /requests/:code/accept|reject|cancel`, `GET /reviews`
- **Admin (`/admin`):** `GET /stats`, `/audit`, `GET /drivers`, `GET /drivers/:id`, `PATCH /drivers/:id/verification`, `POST /documents/purge-expired`, `GET /documents/:id/download`, `PATCH /documents/:id`, `GET /users`, `GET /users/:id`, `PATCH /users/:id/status`, `GET /rides`, `GET /rides/:id`, `POST /rides/:id/cancel`, `GET /bookings`, `GET /bookings/:code`

### Goods Transport (New, Uncommitted)
- **Customer (`/goods`):** `GET /categories`, `POST /estimate`, `GET/POST /bookings`, `GET /bookings/:code`, `GET /bookings/:code/files/:fileId`, `POST /bookings/:code/cancel`, `POST /bookings/:code/confirm-receipt`, `GET /bookings/:code/quotes`, `POST /bookings/:code/quotes/:quoteId/select`, `GET/POST /bookings/:code/complaints`
- **Driver (`/driver/goods`):** `GET/POST/PATCH /profile`, `PUT /availability`, `POST /verification`, `GET/POST /vehicles`, `PUT/DELETE /vehicles/:id`, `GET/POST /documents`, `GET /requests`, `GET /requests/:code`, `POST /requests/:code/accept|decline`, `POST/DELETE /requests/:code/quote`, `GET /jobs`, `GET /jobs/:code`, `POST /jobs/:code/status`, `POST /jobs/:code/proof`, `POST /jobs/:code/cancel`, `GET /files/:code/:fileId`
- **Admin (`/admin/goods`):** `GET /stats`, `/audit`, `GET/POST /categories`, `PATCH /categories/:key`, `GET /bookings`, `GET /bookings/:code`, `GET /bookings/:code/files/:fileId`, `POST /bookings/:code/cancel|deliver|complete`, `GET /providers`, `GET /providers/:id`, `PATCH /providers/:id/verification|suspension`, `GET /vehicles`, `PATCH /vehicles/:id`, `GET /complaints`, `PATCH /complaints/:id`

---

## 4. Authentication & Role-Based Permissions

- **Roles:** `passenger`, `driver`, `admin` (every driver also holds `passenger`).
- **Passwords:** Argon2 hashed; login compares identically for unknown user and wrong password.
- **Sessions:** Short-lived JWT access token (`Authorization: Bearer`) + rotating hashed refresh token in HTTP-only cookie (`SameSite` configurable, `Secure` in production / `SameSite=none`).
- **Origin check:** `requireTrustedOrigin` enforced on `/auth/*` cookie routes.
- **Rate limits:** `apiLimiter` (1500/15m), `registerLimiter` (10/15m), `refreshLimiter` (100/15m), `adminPinLimiter` (20 failed/15m), `loginLimiters` (20/IP + 10/account across phone & email), `passwordCheckLimiter`, and `goodsWriteLimiter`.
- **Admin PIN:** Constant-time SHA-256 `timingSafeEqual` against server-only `SUPERADMIN_PIN`.

---

## 5. Validation & Error Handling

- Zod 4 validates request bodies, params, and query strings (`validateBody`, `validateParams`, `parseQuery`).
- Centralized `AppError` + Express `errorHandler` maps HTTP statuses cleanly without leaking stack traces or secrets.
- `goodsWriteLimiter` and MongoDB duplicate/transaction errors return clear messages.
- Cloudinary `404` errors in `getResource()` map to `AppError(404, 'Uploaded file not found')`.

---

## 6. Cloudinary Integration & Upload Security

- **Provider:** Official `cloudinary` v2 SDK (zero R2/AWS S3 code or packages present).
- **Flow:** 3-step signed upload (`POST /api/uploads/sign` → direct upload → `POST /api/uploads/finalize`). API secret never leaves the server.
- **Supported purposes (`FILE_PURPOSES`):** `profile_photo`, `vehicle_photo` (public, max 5 MB, images only); `driving_licence`, `vehicle_registration`, `insurance`, `permit` (private `authenticated`, max 10 MB, images/PDF); `goods_photo`, `delivery_proof` (private `authenticated`, max 5 MB, images only).
- **Magic-byte validation:** `detectFileSignature()` verifies real leading bytes (`JPEG`, `PNG`, `WebP`, `PDF`) and checks `resourceType` consistency; invalid uploads are destroyed on Cloudinary and rejected (`415`).
- **Private access:** Verification docs, goods photos, and delivery proof never expose permanent URLs. Access uses short-lived signed `private_download_url` (`DOCUMENT_URL_TTL_SECONDS`, default `300s`).
- **Retention & deletion:** `purgeExpiredDocuments()` deletes only expired private files (`retainUntil <= now`). Files referenced by active/approved `DriverDocument` or goods bookings cannot be deleted.
- **Audit:** Admin document views log `document.accessed`; goods file access logs `goods_file.accessed`.

---

## 7. Booking & Quotation Workflows

- **Ride Bookings:** MongoDB transaction + `lockRide` revision bump prevents overselling and double bookings. Refuses bookings if fare/departure changed after the passenger viewed the ride.
- **Goods Fixed-Price Bookings:** Admin-configured category rates compute estimates (`distanceKm`, `vehicleFare`, `loadingCharge`, `unloadingCharge`, `total`). Price changes stop bookings at stale estimates.
- **Goods Quote Bookings:** Places outside listed towns or unpriced categories require quotes. Drivers submit/update/withdraw one active quote per booking (`one_active_quote`). Quotes expire at `expiresAt` or `pickupAt`. Selecting two quotes simultaneously confirms only one (`revision` lock). Contact details are masked from drivers until a job is agreed.

---

## 8. Driver Assignment & Cancellation Logic

- **Rides:** Verified driver + approved vehicle required. Overlapping rides prevented by `scheduleRevision` lock. Drivers can cancel accepted bookings until ride start; admins can cancel scheduled or active rides with a reason.
- **Goods:** Only one of several drivers accepting simultaneously gets the job. Driver giving up before pickup reopens the job (fixed-price or quote mode) and excludes that driver via `previousAssignments`. After pickup, only an admin can cancel/complete. Delivery is proven by photo upload **or** a hidden 5-attempt-limited `deliveryCode` (or admin override).

---

## 9. Notifications & Socket.IO Tracking

- **Notifications:** Stored in MongoDB and pushed via Socket.IO `notification` event to `user:<userId>`. Client (`live.service.ts`) invalidates TanStack Query caches automatically (no polling).
- **Live Driver Location:**
  - `ride:join` checks sender is the ride's driver or a `confirmed` passenger; emits cached location only when ride is `active` and `currentLocationUpdatedAt` is fresh (`<= 10 min`).
  - `driver:location` validates bounds, driver ownership, and `active` ride status; saves `currentLocationUpdatedAt`; broadcasts `ride:location` only to `ride:<rideId>`.
  - `evictUserFromRide` removes cancelled/rejected passengers immediately.
  - Client queues `rideSubscribers` across async socket connection and clears on sign-out.
  - Driver GPS watcher lives in global Zustand store (`liveLocation.store.ts`), persists across `/driver/*` navigation, prompts via `ConfirmSheet` on active rides, and clears cleanly on `PERMISSION_DENIED`.

---

## 10. Admin Functionality

- **Rides Admin UI (COMPLETED):** 10 lazy-loaded pages under `client/src/pages/admin/` (overview stats, drivers queue & verification, users & suspension, rides & admin cancellation, bookings, audit log). Signed-URL document viewer uses synchronous `window.open` to avoid popup blockers.
- **Goods Admin API (API ONLY):** Complete endpoints for stats, audit log, categories CRUD/pricing, bookings oversight/cancellation/delivery/completion, provider verification/suspension, vehicle review, and complaints management. **No Goods Admin UI pages yet.**

---

## 11. Frontend-to-Backend Integration Status

All client services under `client/src/services/`:
`admin.service.ts`, `api.ts`, `auth.service.ts`, `bookings.service.ts`, `driver.service.ts`, `goods.service.ts` *(driver onboarding subset only)*, `health.service.ts`, `live.service.ts`, `notifications.service.ts`, `rides.service.ts`, `upload.service.ts`, `user.service.ts`.

- **Passenger & Taxi Driver & Admin (Rides):** Fully connected to real APIs — no mock services remain.
- **Goods Driver Onboarding (`/driver/goods`, `/driver/goods/vehicles/*`):** Connected to real `/driver/goods/*` and `/goods/categories` APIs.
- **Goods Customer Booking/Quotes, Goods Driver Jobs/Quotes, Goods Admin:** Backend APIs completed, frontend services/pages **not started**.

---

## 12. Mock APIs or Mock Data Still Present

- **Production source (`client/src/`, `server/src/`):** **None.** `git grep -i mock` returned **0 matches** outside test files.
- **Test fixtures only:** `client/src/test/goodsData.ts` (used exclusively by Vitest unit/component tests).
- **Static curated reference data:** `server/src/data/places.ts`, `client/src/data/places.ts`, `client/src/data/routes.ts` (6 main Kerala towns: Perinthalmanna, Manjeri, Malappuram, Kozhikode, Kochi, Thrissur), and `server/src/data/goods.ts` (districts & goods types).

---

## 13. Backend Tests & Results (`npm test` — Isolated `MongoMemoryReplSet`)

**Command:** `npm test` in `server/`  
**Result:** **PASS — 134 / 134 tests passed, 0 failed** (`188.19s`)

| Test File | Key Scenarios Covered | Status |
| --- | --- | --- |
| `auth.test.ts` | Register/login (phone/email), Argon2, token rotation & reuse detection, concurrent refresh, CSRF origin check, role separation, suspension, rate limits, security headers | **PASS** (20 tests) |
| `booking.test.ts` | Search, booking lifecycle to review, concurrent oversell protection, duplicate booking race, cancel vs accept race, privacy, notifications, WebSocket auth | **PASS** (9 tests) |
| `driver.test.ts` | Profile update, become driver, document verification, rejection, vehicle privacy, ride publish, concurrent overlap protection | **PASS** (7 tests) |
| `management.test.ts` | Ride edit/booking race, fare/vehicle filtering, cancel accepted, ride start notification, vehicle delete race, password change, admin access/stats/suspension/cancel/audit | **PASS** (15 tests) |
| `migration.test.ts` | Optional email migration & rollback safety | **PASS** (6 tests) |
| `profile.test.ts` | Passenger profile defaults, persistence, phone change password check & limiter, email add/remove, role tampering prevention | **PASS** (10 tests) |
| `upload.test.ts` | Magic-byte validation (JPEG/PNG/WebP/PDF, spoofed HTML/SVG/EXE), filename sanitization, signed upload secret protection, size/type limits, cross-folder rejection, ownership, audit log, 409 delete guard, 400 invalid purpose, 404 mismatched purpose | **PASS** (8 tests) |
| `location.test.ts` | Socket room authorization, active-ride-only broadcast, non-driver spoofing blocked, stale location suppressed, fresh cache sent to late joiner | **PASS** (1 test) |
| `goodsAdmin.test.ts` | Admin-only access, default categories, pricing estimates, quote triggers, category CRUD, price change invalidation, suspension, booking cancel/complete, complaints, separate audit log, private goods/proof uploads | **PASS** (12 tests) |
| `goodsBooking.test.ts` | Role auth, immediate/scheduled bookings, unlisted places, validation, private photos, rate limit, pagination, contact masking, accept race, cancel vs accept race, decline, status transitions, delivery proof, customer cancel | **PASS** (16 tests) |
| `goodsProvider.test.ts` | Provider registration, verification requirements, rejection, licence change invalidation, vehicle validation & load limit, re-approval on edit, private paper kind check, isolation from passenger verification, targeted request routing | **PASS** (11 tests) |
| `goodsQuote.test.ts` | Compare/select quotes, quote validation, replace/withdraw, expiration, pickup cap, concurrent select race, select vs withdraw race, suspended provider quote blocked, cancel closes quotes | **PASS** (10 tests) |
| `goodsReopen.test.ts` | Driver give-up reopens fixed/quoted jobs, extended window, admin-only post-pickup stop, give-up vs cancel race, delivery code verification & 5-try lockout, contact-detail detector | **PASS** (9 tests) |

*(Total: 134 passed, 0 failed.)*

---

## 14. Frontend Tests & Results (Vitest + jsdom)

**Command:** `npm test` (`vitest run`) in `client/`  
**Result:** **PASS — 24 / 24 tests passed across 3 files** (`31.39s`)

| Test File | Tests | Result |
| --- | --- | --- |
| `src/lib/goods.test.ts` | 6 | **PASS** |
| `src/pages/driver/goods/GoodsDriverPage.test.tsx` | 9 | **PASS** (register area, request verification, refusal, availability toggle) |
| `src/pages/driver/goods/GoodsVehiclePage.test.tsx` | 9 | **PASS** (redirect unregistered, add vehicle + photo, field errors, insurance end date, refused paper reason, delete confirmation) |

*Note: Existing passenger/ride/admin pages do not yet have Vitest or Playwright E2E test suites.*

---

## 15. TypeScript, ESLint & Production Build Results

| App | `typecheck` | `lint` | `build` | Notes |
| --- | --- | --- | --- | --- |
| `server/` | **PASS** (exit 0) | **PASS** (exit 0) | **PASS** (exit 0) | Clean |
| `client/` | **PASS** (exit 0) | **PASS** (exit 0) | **PASS** (exit 0, `6.72s`) | Main chunk `593.26 kB` (`> 500 kB` Vite warning; admin chunk split at `23.54 kB`) |

---

## 16. Security & Concurrency Testing

Verified via automated tests in `server/src/tests/`:
- **Concurrency:** simultaneous registrations, simultaneous token refreshes, concurrent seat bookings/accepts/cancels, concurrent ride publishes, edit vs booking race, vehicle delete vs publish race, goods multi-driver accept race, cancel vs accept race, quote select vs select race, quote select vs withdraw race, give-up vs cancel race.
- **Security:** Argon2 hashing, hashed refresh tokens, token reuse revocation, cross-origin CSRF rejection, JWT validation, RBAC enforcement, instant suspension, brute-force rate limits (phone+email combined), magic-byte upload checks, private Cloudinary `authenticated` access, cross-driver download isolation, contact detail masking before goods job agreement, 5-attempt `deliveryCode` lockout, and Socket.IO room authorization + eviction.

---

## 17. Environment & Deployment Readiness

- **Configs present:** `render.yaml` (Node `22.13.0`, `/api/health`, `COOKIE_SAME_SITE=none`, `TRUST_PROXY_HOPS=1`) and `client/vercel.json` (SPA rewrite).
- **Required Render env vars:** `NODE_ENV=production`, `CLIENT_URL=https://client-ashen-chi-20.vercel.app`, `COOKIE_SAME_SITE=none`, `TRUST_PROXY_HOPS=1`, `MONGODB_URI`, `JWT_ACCESS_SECRET` (32+ chars), `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, and `SUPERADMIN_PIN` (required for `/api/auth/admin-pin`).
- **Required Vercel env var:** `VITE_API_URL=https://seatgo.onrender.com/api` (baked in at build time).
- **Security reminder:** Rotate any MongoDB Atlas password previously shared in chat and replace default seed passwords before public launch.

---

## 18. Files Created & Modified (Current Uncommitted Working Tree)

- **Modified (24 files):**
  - `README.md`, `client/package.json`, `client/package-lock.json`, `client/vite.config.ts`
  - `client/src/components/profile/RoleSwitchLink.tsx`, `client/src/pages/NotificationsPage.tsx`, `client/src/pages/driver/DriverProfilePage.tsx`, `client/src/routes/router.tsx`, `client/src/services/upload.service.ts`, `client/src/types/notification.ts`
  - `server/package.json`, `server/src/middleware/rateLimit.ts`, `server/src/models/AuditLog.ts`, `server/src/models/Complaint.ts`, `server/src/models/DriverDocument.ts`, `server/src/models/Notification.ts`, `server/src/models/StoredFile.ts`, `server/src/models/index.ts`, `server/src/routes/index.ts`, `server/src/routes/upload.routes.ts`, `server/src/services/audit.service.ts`, `server/src/services/file.service.ts`, `server/src/services/verification.service.ts`, `server/src/validators/upload.validators.ts`
- **Untracked / Created:**
  - **Client:** `src/components/goods/*` (7 files), `src/hooks/useGoods.ts`, `src/lib/goods.ts`, `src/lib/goods.test.ts`, `src/pages/driver/goods/*` (4 files), `src/services/goods.service.ts`, `src/test/*` (3 files), `src/types/goods.ts`
  - **Server:** `src/controllers/goods*.controller.ts` (3), `src/data/goods.ts`, `src/models/Goods*.ts` (5), `src/routes/goods.routes.ts`, `src/scripts/addGoodsCategories.ts`, `src/services/goods*.ts` (7), `src/tests/goods*.test.ts` & `goodsHelpers.ts` (6), `src/utils/contactDetails.ts`, `src/validators/goods.validators.ts`

---

## 19. Known Bugs, Incomplete Functionality & Blockers

1. **Goods Customer, Driver Jobs/Quotes & Admin UIs not built:** All `/api/goods`, `/api/driver/goods/requests|jobs`, and `/api/admin/goods` APIs are implemented and tested, with no frontend pages yet.
2. **Passenger Review Form UI missing:** `POST /api/bookings/:code/review` exists on the backend; no client form yet.
3. **Payments & Ride Complaints not started:** `Payment` is schema-only; `Complaint` is wired for goods bookings only.
4. **Small intermediate towns & stop search not implemented:** Only 6 main towns exist in `places.ts`; `searchRides()` matches exact origin/destination only (ignores `ride.stops`).
5. **OpenStreetMap `<iframe>` flicker:** `LiveDriverLocationCard.tsx` reloads the iframe every 5 seconds on coordinate updates (Leaflet upgrade deferred).
6. **Admin PIN env var blocker:** `/api/auth/admin-pin` returns `503` until `SUPERADMIN_PIN` is set on the server/Render.
7. **Bundle size warning:** Client main JS bundle is `593.26 kB` (above Vite's `500 kB` threshold).
8. **No browser E2E suite (Playwright/Cypress):** Cross-browser and live Render/Vercel end-to-end flows are not automated.

---

## 20. Current Git Branch, Uncommitted Changes & Unpushed Commits

- **Current branch:** `main` at `72c4a4a` (**0 unpushed commits**, up to date with `origin/main`).
- **Other local branches:**
  - `DEPLOY` at `4e794fd` *(local branch is behind `origin/DEPLOY` by 6 commits; `origin/DEPLOY` was previously pushed to `72c4a4a` via `git push origin main:DEPLOY`)*
  - `feature/client-auth` at `4fa37ca` *(ahead of `origin/feature/client-auth` by 2 commits)*
  - `gpsadd` at `5a5f1a8` *(in sync with `origin/gpsadd`, merged into `main`)*
- **Uncommitted changes:** 24 modified files + 40+ untracked Goods Transport & test files listed in Section 18.
