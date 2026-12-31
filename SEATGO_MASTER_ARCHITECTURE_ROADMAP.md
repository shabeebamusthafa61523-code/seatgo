# SeatGo: Master Architecture and Development Roadmap

**Vision:** SeatGo – One Platform for Every Transportation Need
**Services:** Passenger Rides · Goods Transport · Vehicle Assistance · Vehicle Rental
**Prepared:** 30 December 2026
**Basis:** source code on branch `main` at commit `72c4a4a` plus the uncommitted working tree
**Status:** audit and plan only. No source, model, API, package, database, commit or deployment was changed.

### How to read this report

| Label | Meaning |
| --- | --- |
| **[EXISTS]** | In the code today |
| **[PARTIAL]** | Partly built, or built on one side only |
| **[NEW]** | Proposed here. Not in the code |
| **[CHANGE]** | Exists and needs a change before reuse |
| **[VERIFY]** | Needs confirmation by a lawyer, tax adviser or the relevant authority. Not legal advice |

Paths are relative to `server/src` or `client/src` unless stated otherwise. Prices, radii, time limits and percentages marked "setting" are for the business to decide. None is proposed as a fact.

## Contents

1. [Executive summary](#1-executive-summary)
2. [Current project audit](#2-current-project-audit)
3. [Existing versus missing features](#3-existing-versus-missing-features)
4. [Unified architecture](#4-unified-architecture)
5. [The four service designs](#5-the-four-service-designs)
6. [Database design](#6-database-design)
7. [API design](#7-api-design)
8. [Admin dashboard architecture](#8-admin-dashboard-architecture)
9. [User roles and permissions](#9-user-roles-and-permissions)
10. [Phased roadmap](#10-phased-roadmap)
11. [Risks and dependencies](#11-risks-and-dependencies)
12. [Kerala and India considerations](#12-kerala-and-india-considerations)
13. [Recommended development order](#13-recommended-development-order)
14. [Final recommendations](#14-final-recommendations)
15. [Closing summary](#15-closing-summary)

---

## 1. Executive summary

SeatGo has a sound base. One account, one login, one API and one design already serve passengers, drivers and admins. The server uses transactions, stores private documents safely and records admin actions. That base can carry four services without a rewrite.

| Service | Backend | Frontend | Can it operate today? |
| --- | --- | --- | --- |
| Passenger Rides | Built and tested | Built, with some gaps and two confirmed bugs | Technically yes, with cash. Legal position needs checking (section 12) |
| Goods Transport | Built and tested | Provider registration only | **No.** There are no customer, job or admin screens |
| Vehicle Assistance | Nothing | Nothing | No |
| Vehicle Rental | Nothing | Nothing | No |

**The five findings that matter most**

1. **Goods Transport is the closest win.** All 54 of its endpoints exist, but no admin screen can approve a goods driver or set a price. It is also entirely uncommitted, so one disk failure could lose it.
2. **Alerts reach only people with the app open.** There is no push, SMS or email. Goods drivers get no alert at all when a job appears. This is inconvenient for goods and disqualifying for roadside emergencies.
3. **Nothing runs on a timer.** Requests do not expire by themselves, documents do not lapse and nothing can escalate. Assistance dispatch and rental returns both depend on timers.
4. **No money moves through the platform.** `Payment` is an unused model tied to ride bookings. Rental deposits and refunds need a real payment foundation *before* Rental is built, not in Phase 10.
5. **Regulation could decide the plan.** In Kerala, self-drive rental appears limited to licensed operators with black-plate vehicles, and carrying passengers for a fare in a private car is treated as illegal. SeatGo currently verifies a taxi driver without asking for a permit or insurance.

**Main recommendation:** save and finish what exists (Rides, then Goods), build a small shared foundation (alerts, timers, phone verification, admin permissions, maps), then Assistance, then payments, then Rental. Get legal advice now, in parallel, because it can change the scope of Rides and Rental.

---

## 2. Current project audit

### 2.1 Repository state

| Item | Finding |
| --- | --- |
| Branch and commit | `main` at `72c4a4a` |
| Working tree | 60 changed or untracked entries before this report. 24 tracked files are modified |
| Goods Transport | Entirely uncommitted. It exists only on this computer |
| Projects | `client/` and `server/` are separate npm projects with no shared types package |
| Hosting | `render.yaml` defines one API service with **`autoDeploy: true`**. `client/vercel.json` exists for the frontend |
| Local environment | `server/.env` points to a MongoDB Atlas cluster. Starting the server locally would connect to it and create collections and indexes |

### 2.2 Frontend architecture

| Area | Finding |
| --- | --- |
| Stack | React 19, React Router 7, TanStack Query, Zustand, Axios, Tailwind 4, Vite 8 |
| Structure | `pages` → `hooks` → `services` → API, with `components`, `lib` and `types`. Consistent and reusable |
| Pages | 33 page components: 12 public or passenger, 11 driver (2 of them goods), 10 admin |
| Navigation | A fixed set of five items per role (`components/navItems.ts`). There is no place for more services |
| Maps | `RouteMap` is a drawing, not a map. Live location uses an embedded OpenStreetMap frame |
| Language | A user can save English, Malayalam or Hindi, but every screen is English |
| Installable app | Manifest and icons exist. There is no service worker, so no push and no offline support |
| Tests | Vitest and React Testing Library, covering goods registration work only |
| Resilience | No error boundary, so a rendering error can blank the whole app |

### 2.3 Backend architecture

| Area | Finding |
| --- | --- |
| Stack | Express 5, Mongoose 9, Zod 4, TypeScript 6, Socket.IO 4, Cloudinary, argon2 |
| Structure | routes → validators → controllers → services → models |
| Size | 121 endpoints: 67 for shared, ride and admin features, 54 for goods |
| Models | 19, with indexes built at startup |
| Consistency | `inTransaction` retries conflicts. `revision` counters stop two people taking the same seat or job |
| Tests | 134 server tests against an isolated database |
| Missing | Job scheduler, queue, Redis, payment provider, SMS, email, push, geocoding and routing |

### 2.4 Authentication

**[EXISTS]** Phone or email with a password. Passwords use argon2. Access tokens last 15 minutes. Refresh tokens rotate, are stored hashed and last 30 days. Every request reads the account again, so a suspension applies at once.

| Gap | Why it matters |
| --- | --- |
| Phone numbers are never verified | Fake bookings, wrong contacts, account takeover disputes |
| No password reset | A user who forgets a password is locked out |
| No second factor for admins | Admins can see identity documents |
| Admin PIN (`SUPERADMIN_PIN`) is shared and signs in as the **newest active admin** | The audit log can name the wrong person. It must go before admin permissions mean anything |

### 2.5 Roles and permissions

`User.roles` holds any of `passenger`, `driver` and `admin`. One account can hold several. `requireRole` checks one role per route. Goods adds a second layer: `requireProvider` checks a separate goods profile for verification, suspension and a matching licence.

**That second layer is the right pattern for all future services.** What is missing: any division between admins, any provider who is not a driver, and businesses with staff.

### 2.6 Models and relationships

```
User ─┬─ Session (many)
      ├─ PassengerProfile (1)
      ├─ DriverProfile (1) ──── Vehicle (many) ── Ride (many) ── Booking (many) ── Review (0..1)
      │                                                                      └──── Payment (unused)
      ├─ GoodsProviderProfile (1)
      │     └─ GoodsVehicle (many) ── GoodsQuote (many)
      ├─ GoodsBooking (many, as customer or driver) ── GoodsVehicleCategory (copied in)
      ├─ DriverDocument (many) ── StoredFile
      ├─ Notification (many)
      └─ Complaint (many) ── Booking or GoodsBooking
AuditLog ── admin and target
```

| Model | Tied to one service? | Verdict |
| --- | --- | --- |
| `User`, `Session`, `StoredFile`, `Notification`, `AuditLog` | No | Reuse |
| `PassengerProfile` | Named for rides, but any customer can use it | Reuse as the customer profile |
| `DriverDocument` | Links to a taxi or goods vehicle | Extend with optional links |
| `Complaint` | Already has optional links to both booking types | Extend the same way |
| `Review` | Rides only | Keep for rides. Add a separate model for the others |
| `Payment` | Rides only, never used | Redesign before first use |
| `Vehicle`, `Ride`, `Booking` | Rides | Leave alone |
| Six `Goods…` models | Goods | Leave alone |

### 2.7 Files, notifications and live updates

| System | What works | What is missing |
| --- | --- | --- |
| **Uploads** | Signed uploads, real file type checks, private files behind links that expire, access to documents recorded, retention date | Purposes are a fixed list. Only `passenger` and `driver` roles can upload. The retention purge must be started by hand |
| **Notifications** | Saved with the change that caused them, then sent live | Nothing reaches a closed app. The saved "ride updates" and "tips" choices are never read. The list stops at 100 |
| **Socket.IO** | Signed-in connections, a room per user, a room per ride, driver location with passenger access checks | Location works for rides only. Rooms are in one server's memory. Each GPS update reads and writes the database |

### 2.8 Admin dashboard

**[EXISTS]** Overview, drivers and their documents, users, rides, bookings and an activity log.
**[PARTIAL]** Goods has 19 admin endpoints and **no screens**.
**Missing:** payments, disputes screen, pricing screen, reports, settings and admin permissions.

### 2.9 Goods Transport implementation

| Part | State |
| --- | --- |
| Provider profile, vehicles, documents, verification rules | Built and tested, with screens |
| Categories, prices, estimates | Built and tested. No admin screen |
| Fixed-price and quote bookings, driver reopening, proof of delivery, delivery code, receipt | Built and tested. No screens |
| Complaints | Built and tested. No screens |
| Notifications | **Only one exists:** "Your driver cancelled". New jobs, quotes, status changes and verification decisions send nothing |
| Reviews, tracking, payments | Not built |
| Expiry | Expired requests are hidden but never closed |

### 2.10 Defects and weaknesses found in the source

| # | Finding | Where | Severity |
| --- | --- | --- | --- |
| 1 | A taxi driver can be verified with only a licence and registration. Insurance and permit are optional | `services/verification.service.ts`, `assertDocuments` | **High** |
| 2 | A taxi driver's licence expiry is checked at verification and never again. An expired licence can keep publishing rides | `services/ride.service.ts`, `findAvailableDrivers` | **High** |
| 3 | Shared admin PIN acts as the newest admin | `services/auth.service.ts` | **High** |
| 4 | One driver can accept several goods jobs at the same time, and goods jobs that clash with a ride | `services/goodsProvider.service.ts`, `claimProviderAndVehicle` | Medium. May be intended for part loads, but nobody has decided |
| 5 | Goods drivers are not told about new requests | `services/goodsBooking.service.ts` | **High** for launch |
| 6 | Suspending a user does not deal with their open rides or goods jobs | `services/admin.service.ts`, `setUserStatus` | Medium |
| 7 | The retention purge removes files by upload age, even if the document is still the basis of an approval or the photo is evidence in a dispute | `services/file.service.ts`, `purgeExpiredDocuments` | Medium |
| 8 | Older documents can be a plain web link instead of a private upload | `services/verification.service.ts`, `submitDocument` | Medium |
| 9 | Driver profile scrolls sideways on phones once a taxi vehicle exists | `components/driver/VehiclesCard.tsx` | Low |
| 10 | "View document" leaves an empty tab | `VerificationCard.tsx`, `AdminDriverPage.tsx` | Medium |
| 11 | The admin activity page crashes on an unknown action. Goods actions are kept out of it for that reason | `pages/admin/AdminActivityPage.tsx` | Medium |
| 12 | The "driver cancelled" goods notification links to a page that does not exist | `services/goodsDriver.service.ts` | Medium |
| 13 | Rate limits are counted in one server's memory | `middleware/rateLimit.ts` | Medium when scaling |
| 14 | Six towns and their distances are fixed in code, in both projects | `data/places.ts` and the client copy | Blocks growth |

Findings 9 and 10 were seen in a browser during earlier testing. The others were read from source and were not reproduced for this report.

---

## 3. Existing versus missing features

| Capability | Implemented | Partial | Missing | Reuse or change |
| --- | --- | --- | --- | --- |
| One account, several roles | ✔ | | | Reuse |
| Login and sessions | ✔ | | | Reuse |
| Phone verification, password reset | | | ✔ | New |
| Admin permissions, admin MFA | | | ✔ | New |
| Provider profile per service | Goods | Rides (`DriverProfile`) | Assistance, Rental | Copy the goods pattern |
| Providers who are not drivers | | | ✔ | New role |
| Business providers with staff | | | ✔ | New, can wait |
| Document upload and review | ✔ | | New document types | Extend |
| In-app notifications | ✔ | Goods | | Extend |
| Push, SMS | | | ✔ | New. Essential |
| Timed jobs | | | ✔ | New. Essential |
| Live tracking | Rides | | Goods, Assistance, Rental | Generalise |
| Real map, address search, road distance | | | ✔ | New. Essential for Assistance |
| Nearby-provider search | | Rides near a point | Providers near a point | New |
| Fixed price and quotes | Goods | | | Reuse the pattern |
| Availability calendar | | | ✔ | New, Rental |
| Payments, refunds, payouts, commission | | | ✔ | Redesign `Payment` |
| Ratings | Rides API | No ride review form | Goods, Assistance, Rental | New shared model |
| Complaints | Goods API | Rides have no endpoint | Screens | Extend |
| Audit log | ✔ | | | Extend actions |
| Reports | | Counts only | ✔ | New |
| Malayalam and Hindi | | Choice is saved | Translations | New |

---

## 4. Unified architecture

### 4.1 Principles

1. **One account, many capabilities.** A person signs up once. Each service they offer adds a profile, not another account.
2. **Share the platform, separate the workflow.** Identity, files, alerts, money and audit are shared. Bookings are not.
3. **Verification belongs to the service.** Approval for goods never grants approval for towing.
4. **Add beside, do not rewrite.** New services must not change ride behaviour.
5. **One deployable server.** A modular monolith suits this size. Splitting into microservices would add cost and no benefit now.

### 4.2 Shape

```
                    ┌────────────── One web app ──────────────┐
                    │ Customer · Provider · Admin areas       │
                    │ Service switcher: Rides Goods Help Rent │
                    └───────────────────┬─────────────────────┘
                                 One API and login
   ┌──────────────┬───────────────┬─────┴─────────┬───────────────┐
   │ RIDES        │ GOODS         │ ASSISTANCE    │ RENTAL        │  separate
   │ Ride,Booking │ GoodsBooking  │ Assistance-   │ RentalBooking │  workflows
   │              │ GoodsQuote    │ Request,Offer │ Calendar      │
   └──────┬───────┴───────┬───────┴───────┬───────┴───────┬───────┘
          └───────────────┴───────┬───────┴───────────────┘
   SHARED: accounts · provider checks · documents and files · alerts · timed jobs
           tracking · payments and ledger · reviews · complaints · audit · settings
```

### 4.3 What is shared and what is separate

| Shared | Separate per service |
| --- | --- |
| `User`, login, sessions, customer profile | Provider profile and its verification status |
| File storage and access rules | Which documents are required |
| Notification store and delivery channels | Notification wording and triggers |
| Payment, refund, payout and ledger | Price rules, cancellation rules, deposits |
| Complaint handling and reasons | Evidence and possible outcomes |
| Review storage | Rating totals, kept on each provider profile |
| Audit log, admin permissions, settings | Status lists and allowed transitions |
| Tracking transport | Who may see whom, and when |

### 4.4 Why not one generic booking

| | Rides | Goods | Assistance | Rental |
| --- | --- | --- | --- | --- |
| What is reserved | A seat on a planned trip | A vehicle and driver for one load | The nearest able helper, now | A vehicle for a period |
| Who starts | Driver publishes | Customer asks | Customer asks urgently | Customer picks from stock |
| Matching | Search | Browse or quote | Timed dispatch by distance | Calendar |
| Time scale | Hours to days | Hours to days | Minutes | Hours to weeks |
| Price | Per seat | Rate or quote | Call-out plus distance plus extras | Period, deposit, extras |
| Ends when | Trip completes | Goods received | Vehicle fixed or towed | Vehicle returned and inspected |

A single model would need many optional fields and status exceptions, so each service would be able to break the others. Instead, every booking follows the same **conventions**: a readable code with a service prefix, copies of price and vehicle details, a status history, a `revision` counter, a transition table like `services/goodsStatus.ts`, and an audit entry for admin actions.

Lists that cross services (My activity, admin search, payments) use a small reference: `{ service, bookingId, code }`.

### 4.5 One provider, many services

```
User ── DriverProfile            licence, taxi verification
     ├─ GoodsProviderProfile     goods verification, areas
     ├─ AssistanceProviderProfile [NEW]  skills, base, live position
     └─ RentalProviderProfile     [NEW]  business licence, branches
```

- Each profile has its own status, suspension, rating and availability.
- **The driving licence stays in one place** (`DriverProfile`) and services check it there.
- **Availability must be cross-checked.** A provider on an active ride must not be sent to a breakdown. Add one shared function, `findActiveCommitments(userId)`, which each service calls inside its assignment transaction. Today no such check exists between rides and goods.
- Suspending the *account* stops everything. Suspending a *profile* stops one service.
- If the same vehicle is used in two services, it is registered in each. A shared vehicle registry is not worth building yet. An admin warning for repeated number plates is enough.

### 4.6 Changes to shared code and their effect on Passenger Rides

| Proposed change | Effect on Rides | Risk |
| --- | --- | --- |
| Add role `provider` | None. Existing roles stay | Low |
| Add optional links and kinds to `DriverDocument` | None. Same method goods already used | Low |
| Add purposes to `StoredFile` | None | Low |
| Add optional links to `Complaint` | None. Ride complaints also become possible | Low |
| Redesign `Payment` | None in code: nothing writes it. **Confirm the production collection is empty first** | Low |
| New `ServiceReview`; leave `Review` alone | None | Low |
| Add kinds `assistance`, `rental`, `payment` to `Notification` | The web app must handle them before the server sends them | Low |
| General tracking rooms | Keep the current ride events as they are and add new ones | Medium |
| Require permit and insurance for taxi drivers | **Changes who can publish.** Existing drivers need notice and a grace period | High. Business decision |
| Replace admin PIN | Admins sign in differently | Medium |

---

## 5. The four service designs

### 5.1 Passenger Rides [EXISTS]

| # | Topic | Design |
| --- | --- | --- |
| 1 | Customer journey | Search → ride details → request seats → driver confirms → follow live location → arrive → review **[PARTIAL: no review form]** |
| 2 | Provider registration and verification | Become a driver → licence → vehicle → documents → admin approval. **[CHANGE]** Require insurance and the correct permit, and recheck expiry daily |
| 3 | Booking workflow | Ride: scheduled → active → completed, or cancelled. Booking: requested → confirmed → completed, or rejected or cancelled |
| 4 | Matching | Passenger searches by town or by distance. Driver accepts or rejects. **[NEW]** Close requests the driver never answers |
| 5 | Pricing | Driver sets ₹10–5,000 per seat. The app suggests a price. **[VERIFY]** Aggregator rules may require the state fare band |
| 6 | Cancellation and refund | Either side can cancel before the start. No fee, no refund, because no money is taken. **[NEW]** Record reasons, then apply policy when payments exist |
| 7 | Notifications | In-app for request, answer, cancel, start and complete **[EXISTS]**. Add push and departure reminders **[NEW]** |
| 8 | Tracking | Live location during an active ride, for confirmed passengers only **[EXISTS]** |
| 9 | Payment | Cash directly to the driver. **[NEW]** Record cash first, online later |
| 10 | Admin controls | View, cancel a ride, verify drivers, suspend users **[EXISTS]**. Add complaints **[NEW]** |
| 11 | Models | `Ride`, `Booking`, `Vehicle`, `DriverProfile`, `Review` |
| 12 | Endpoints | `/rides`, `/bookings`, `/driver`, `/drivers`, `/admin` (section 7) |
| 13 | Security and validation | Seat locking, own-ride block, schedule overlap check **[EXISTS]**. Add an SOS button, trip sharing and phone verification **[NEW]** |

### 5.2 Goods Transport [PARTIAL]

| # | Topic | Design |
| --- | --- | --- |
| 1 | Customer journey | Describe goods and addresses → pick vehicle type → see price or ask for quotes → driver assigned → proof of delivery → confirm receipt. Backend exists, **screens missing** |
| 2 | Provider registration and verification | Existing driver → goods profile and areas → vehicle, registration and insurance → submit → admin approval. **Admin screen missing** |
| 3 | Booking workflow | `requested` or `quotation_pending` → `quotation_received` → `confirmed` → `driver_assigned` → `driver_arrived` → `goods_picked_up` → `in_transit` → `delivered` → `completed`, or `cancelled` |
| 4 | Matching | Drivers see jobs in their districts that their vehicle can carry. The first acceptance wins, or the customer picks a quote. **[NEW]** Alert suitable drivers |
| 5 | Pricing | Admin rates by vehicle type and distance. Quotes when distance or rate is unknown. Separate loading and unloading charges |
| 6 | Cancellation and refund | Customer before pickup. If the driver gives up before pickup, the job reopens for others. After pickup only an admin can stop it. Refund rules come with payments |
| 7 | Notifications | **[NEW]** New job, new quote, selected or not selected, each status, delivery code, verification result, expiry |
| 8 | Tracking | Status steps exist. **[NEW]** Live location from `driver_assigned` to `delivered`, using the shared tracking service |
| 9 | Payment | Cash or UPI directly, recorded by both sides **[NEW]**. Online later |
| 10 | Admin controls | API for prices, providers, vehicles, jobs and complaints **[EXISTS]**. Screens **[NEW]** |
| 11 | Models | Six existing goods models. No new booking model |
| 12 | Endpoints | 54 existing. Reviews, tracking and payment are new and shared |
| 13 | Security and validation | Contact details hidden until assignment, limited delivery code attempts, private photos, locked jobs **[EXISTS]**. Decide the job-overlap rule. Add a prohibited goods list and declared value **[NEW]** |

### 5.3 Vehicle Assistance [NEW]

**Goal:** the right helper, as fast as possible, with a person stepping in whenever the system fails.

**Launch scope:** jump-start, puncture, minor breakdown repair, towing.
**Hold back:** fuel delivery. The rules found allow regulated *diesel* delivery, and nothing found confirms that petrol may be carried to a stranded driver **[VERIFY]**. Offer towing to the nearest pump instead.

#### 1. Customer journey

1. Tap **Get help now**. The first screen shows the 112 emergency number for injury, fire or danger.
2. Choose the problem. Location is requested *at that moment*, with the reason explained. If refused, the customer types a place or landmark.
3. Confirm the pin, vehicle, number plate, whether they are in a safe place, and a photo if safe.
4. See the call-out charge, what it includes and what could cost extra.
5. Confirm. The screen shows the search live, and the phone number of support is always visible.
6. See the helper's name, photo, vehicle, rating, call button, map and arrival time.
7. Approve any extra cost in the app before work starts.
8. Confirm completion, pay and rate.

#### 2. Provider registration and verification

Profile → skills → base location and working radius → vehicle and equipment → documents → admin review **per skill**. Someone approved for punctures is not approved for towing.

| Skill | Suggested evidence |
| --- | --- |
| All | Identity, address, photo, phone verified, payout account |
| Puncture, jump-start, repair | Trade certificate or experience check, equipment photos |
| Towing | Licence for the vehicle class, registration as the correct vehicle type, insurance covering towed vehicles, equipment photos **[VERIFY]** |

#### 3. Booking workflow

```
searching ─┬─► assigned ─► en_route ─► arrived ─► in_progress ─► completed ─► closed
           │       │           │          │            │
           │       └── provider gives up ─┘            └─ (towing: loaded ─► delivered)
           │              └─► searching again, at the front of the queue
           ├─► needs_operator ─► assigned, or no_provider
           └─► cancelled
```

#### 4. Matching and dispatch

1. **Filter:** approved for the skill, online, not suspended, valid documents, no active commitment in *any* service, position updated in the last few minutes.
2. **Rank:** road travel time, then acceptance record and rating. Straight-line distance only as a fallback, clearly labelled as approximate.
3. **Offer in waves:** alert the nearest few, wait for a short limit, then widen. Wave size, radius and wait are settings.
4. **Accept:** a single database transaction assigns the first acceptance. Everyone else is told at once.
5. **Escalate:** after the last wave, or a fixed total time, move to `needs_operator` and alert staff. Staff can assign by hand or phone a partner.
6. **Watch after acceptance:** if the helper is not moving, or the arrival time keeps slipping, alert support and offer the customer a replacement.

Offers must arrive by push notification **and** SMS. A socket alone reaches only an open app.

#### 5. Pricing and quotation

Call-out charge + distance beyond the included range + service charge + parts, with night or difficult-access extras. Rates are set by an admin per service and area. Parts and unexpected work need an **in-app approval** with the old and new total before the work starts. Towing shows the full distance price up front.

#### 6. Cancellation and refund

| When | Suggested rule (amounts are settings) |
| --- | --- |
| Before assignment | Free |
| Shortly after assignment | Free |
| Helper well on the way, or arrived | Call-out charge may apply, shown before confirming |
| Helper late beyond the promised limit | Free |
| Helper cancels | Free. New search starts automatically. Counts against the helper |
| **Emergency reason** (danger, medical, police, already rescued) | Free at any stage, one tap, no debate. Reviewed later |
| Problem not solved | Call-out only or refund, decided by policy or support |

#### 7. Notifications

Customer: searching, assigned, on the way, arriving, extra cost to approve, completed, delay, no helper found.
Provider: offer (loud, with countdown), withdrawn, cancelled.
Admin: no helper found, helper not moving, safety report.

#### 8. Tracking

Two different permissions:

- **Online position:** used for matching only. Never shown to customers. Latest point only, then deleted.
- **Job position:** shown to that customer from assignment until arrival. Continues to the destination for towing.

**Technical limit:** a web app cannot reliably send location with the screen locked. A pilot can work with the screen kept on. Dependable dispatch will probably need a small native provider app. Decide this before Phase 5.

#### 9. Payment

Pay after the service by UPI, card or recorded cash. Prepayment should not delay an emergency. Optional prepaid deposit for long towing.

#### 10. Admin controls

A live dispatch board: open requests by waiting time, map of available helpers, manual assign and reassign, cancel, contact both sides, adjust a charge with a reason, coverage gaps, service and price settings.

#### 11. Models

`AssistanceProviderProfile`, `AssistanceVehicle`, `AssistanceServiceType`, `AssistanceRequest`, `DispatchOffer` (section 6).

#### 12. Endpoints

`/assistance`, `/provider/assistance`, `/admin/assistance` (section 7).

#### 13. Security and validation

- One open request per customer. Limits on repeated requests.
- Verified phone needed before the first request. Verify inside the request flow so it does not block an emergency.
- Helper sees the area before accepting and the exact pin only after.
- Start code from the customer confirms that the right helper arrived.
- Safety button and trip sharing on both sides.
- Completion photos for towing, before loading and after unloading.
- **The app must never claim to be an emergency service.**

### 5.4 Vehicle Rental [NEW]

**Legal gate:** build for **licensed operators and chauffeur-driven hire** first. In Kerala, renting out a private white-plate car appears to be an offence, and the 1989 scheme found requires at least 50 cabs per licensed operator. A "rent your own car" marketplace should not be designed or advertised until a lawyer confirms a lawful route **[VERIFY]**.

#### 1. Customer journey

1. Choose dates and times, place, self-drive or with driver, and vehicle type.
2. See only vehicles that are truly free, with the **full price**: rent, driver, distance limit, taxes and refundable deposit.
3. Self-drive customers add a licence and identity document. Checked before confirmation.
4. Accept the agreement, pay the rent or advance, and authorise the deposit.
5. At pickup, both sides record photos, fuel, odometer and existing damage. A handover code starts the rental.
6. During the rental: extend, report a breakdown (**creates an Assistance request**), call the owner.
7. At return: photos, readings, then an itemised closing bill.
8. Deposit released. Rate the experience.

#### 2. Provider registration and verification

Business details → rental licence → branches and hours → vehicles with registration, commercial registration type, permit, insurance, fitness and pollution certificates → admin approval of the business **and** each vehicle. A vehicle is hidden automatically when any required document expires. Chauffeurs need their own licence check.

#### 3. Booking workflow

```
pending_payment ─► pending_approval ─► confirmed ─► handed_over ─► returned ─► inspected ─► closed
       │                  │                │             │                        │
    expired            declined        cancelled      overdue                  disputed
                                       no_show
```

`overdue` is reached by a timer and still leads to `returned`. Instant booking skips `pending_approval`.

#### 4. Matching and assignment: the calendar

- The customer picks a vehicle, or a vehicle *class* for operators with several alike.
- Every reservation, manual block, service day and cleaning gap is one row in `RentalBlock`.
- **Preventing double booking:** in one transaction, raise the vehicle's `revision`, search for an overlapping block, then insert. This is the method that already protects driver schedules in `ride.service.ts`.
- Unpaid holds last a few minutes and are released by a timer.
- Times are stored in UTC and shown in Indian time.

#### 5. Pricing and quotation

Hourly, daily and weekly rates, a minimum period, included kilometres and an extra-kilometre rate, weekend or season rates, driver allowance and night charge, delivery fee, taxes and deposit. The system picks the cheapest valid mix of rates and stores the full breakdown with the booking. Group and tempo traveller trips can use a quote.

#### 6. Cancellation, extension and refund

| Case | Suggested rule (amounts are settings) |
| --- | --- |
| Customer cancels | Refund falls in steps as pickup nears. Exact amount shown before confirming |
| Provider cancels | Full refund. Help finding another. Counts against the provider |
| Vehicle unfit at pickup | Full refund |
| No-show | After a grace period, by policy |
| Early return | By policy, stated before booking |
| Extension | Only if the calendar is free. Paid before it takes effect. Agreement addendum added |
| Late return | Grace period, then a stated rate. Alert, call, then admin escalation. Next customer warned |
| Deposit | Released after inspection. Deductions need photos, an itemised claim and time for the customer to answer |

#### 7. Notifications

Booking, approval, payment, document result, pickup reminder, return reminder, overdue, extension answer, deposit released or claimed, vehicle document expiring.

#### 8. Tracking

None by default for self-drive. A tracker fitted in the vehicle needs clear notice, a stated purpose and restricted access **[VERIFY]**. Chauffeur-driven trips can use shared live tracking during the trip.

#### 9. Payment

Online payment is effectively required. Rent and deposit are **separate amounts** and the deposit is never counted as income. A card pre-authorisation has a limited life, so longer rentals may need a collected and refunded deposit. Confirm both with the payment provider.

#### 10. Admin controls

Approve operators and vehicles, see the calendar, handle overdue rentals, decide damage claims, refund, set policies, manage agreement versions, view expiring documents.

#### 11. Models

`RentalProviderProfile`, `RentalVehicle`, `RentalRatePlan`, `RentalBlock`, `RentalBooking`, `RenterVerification`, `RentalAgreement`, `ConditionRecord`, `RentalExtension`, `DamageClaim` (section 6).

#### 12. Endpoints

`/rentals`, `/provider/rentals`, `/admin/rentals` (section 7).

#### 13. Security and validation

- Licence class must match the vehicle and stay valid until the return date. Minimum age is a setting based on insurance terms.
- Condition photos are taken in the app, timestamped by the server and cannot be replaced after both sides confirm.
- The accepted agreement is stored with its version, a hash, the time and the account.
- Identity documents are shown to the provider only when needed, as little as possible, and access is recorded.
- Extra checks for new accounts, high-value vehicles and repeated damage claims.

---

## 6. Database design

### 6.1 Conventions for every new model

- Money: whole **paise** as integers in payment models. Existing rupee fields stay and are converted at one boundary.
- Every booking: `code` (unique), copies of price and vehicle, `status`, `statusHistory`, `revision`, timestamps.
- Every input checked by Zod in the validator and again by Mongoose limits.
- Locations: GeoJSON points with a `2dsphere` index where searched.
- Production index creation should become a deliberate release step. It currently happens at startup.

### 6.2 Existing models to change

| Model | Change | Migration |
| --- | --- | --- |
| `User` | Add role `provider`, `phoneVerifiedAt?`. New signups verify at once, existing users at next use | None |
| `DriverDocument` | Add optional `assistanceProfile`, `assistanceVehicle`, `rentalProfile`, `rentalVehicle`. Add kinds: fitness, pollution, rental licence, business registration, trade certificate, identity | None |
| `StoredFile` | Add purposes: assistance photo, condition photo, damage photo, agreement, identity. Add `holdReason?` so evidence is not purged | None |
| `Complaint` | Add optional `assistanceRequest`, `rentalBooking`, `messages`, `priority`, `assignedTo`, `resolution`, `dueAt` | None |
| `Notification` | Add kinds. Add `service?`, `priority?` | None |
| `AuditLog` | Add actions, optional `service` and `before`/`after` | None |
| `PassengerProfile` | Allow saved free addresses beside listed towns | None |
| `Payment` | Redesign (below) | Confirm the production collection is empty. With permission only |
| `DriverProfile` | Record insurance and permit validity | Existing drivers need a grace period |

### 6.3 New shared models

| Model | Purpose | Important fields | Relationships | Indexes | Status values | Validation |
| --- | --- | --- | --- | --- | --- | --- |
| `AdminAccess` | What an admin may do | permissions[], mfaSecret (encrypted), mfaEnabledAt, isActive | User | user unique | – | Known permissions only. The last super admin cannot be removed |
| `PhoneCode` | One-time codes | phoneHash, codeHash, purpose, attempts, expiresAt | User? | TTL on expiresAt; phoneHash + purpose | – | Few attempts, resend delay, code stored hashed |
| `PushSubscription` | A device that can get push | endpoint, keys or token, platform, lastSeenAt | User | endpoint unique; user | – | Removed when the push service says it is gone |
| `NotificationDelivery` | Proof that an alert was sent | channel, attempts, providerRef, error, sentAt | Notification, User | status + createdAt; TTL | queued, sent, delivered, failed | No private content in logs |
| `Job` | Timed and repeated work | type, payload, runAt, attempts, lockedUntil, uniqueKey | – | status + runAt; uniqueKey unique | pending, running, done, failed | Every handler safe to run twice |
| `TrackingSession` | A permitted live location share | service, bookingId, provider, viewers[], lastPoint, startedAt, endedAt | User, booking | service + bookingId unique while active; TTL after end | active, ended | Valid coordinates, sane speed, viewer check |
| `ServiceReview` | Ratings for goods, assistance and rental | service, bookingId, author, subject, rating, tags, comment, hiddenAt | Users, booking | bookingId + author unique; subject + createdAt | visible, hidden | 1–5, completed bookings only, once |
| `ServicePolicy` | Versioned commission and cancellation rules | service, version, commission, cancellationSteps, validFrom | Admin | service + version unique; service + validFrom | draft, active, retired | Never edited once used. Bookings store the version |
| `PlatformSetting` | Support number, limits, service on or off per area | key, value, updatedBy | Admin | key unique | – | Schema per key |
| `ConsentRecord` | What a user agreed to | purpose, noticeVersion, givenAt, withdrawnAt, source | User | user + purpose + givenAt | – | Append only |

**Money models**

| Model | Purpose | Important fields | Relationships | Indexes | Status values | Validation |
| --- | --- | --- | --- | --- | --- | --- |
| `Payment` (redesigned) | One collection attempt | service, bookingId, payer, payee, purpose (fare, advance, deposit, extension, balance), amountPaise, method, gatewayRef, idempotencyKey | User, booking | idempotencyKey unique; gatewayRef unique partial; service + bookingId | created, authorised, paid, failed, cancelled, partly_refunded, refunded | Amount calculated on the server only |
| `Refund` | Money returned | payment, amountPaise, reason, requestedBy, approvedBy, gatewayRef | Payment | payment; gatewayRef unique partial | requested, approved, processing, completed, failed, rejected | Total never above the payment |
| `LedgerEntry` | Permanent record of who is owed what | account, direction, amountPaise, type, transactionId, reference | User, Payment, Refund, Payout | account + createdAt; transactionId | – | Append only. Each transaction balances to zero |
| `PayoutAccount` | Where a provider is paid | gatewayAccountId, maskedAccount, holderName | User | user unique | pending, verified, rejected | Never store full bank or card numbers |
| `Payout` | Settlement to a provider | provider, amountPaise, period, gatewayRef | User, LedgerEntry | provider + createdAt; gatewayRef unique partial | pending, held, processing, paid, failed | Within the available balance |
| `WebhookEvent` | Payment messages received | eventId, type, receivedAt, processedAt | – | eventId unique | received, processed, failed | Signature checked before saving |

**Later, if businesses need staff:** `Organisation` (name, type, tax details, owner) and `OrganisationMember` (user, permissions, status). Rental profiles should have an optional `organisation` field from the start so this can be added without a rewrite.

### 6.4 Vehicle Assistance models

| Model | Purpose | Important fields | Relationships | Indexes | Status values | Validation |
| --- | --- | --- | --- | --- | --- | --- |
| `AssistanceProviderProfile` | Who can help, with what and where | skills[] {service, status, verifiedAt}, base point, radiusKm, isOnline, currentLocation, locationAt, isSuspended, rating, jobsCompleted, acceptance counts, revision | User unique | `2dsphere` on currentLocation; isOnline + skills | unverified, pending, verified, rejected (each skill also) | Radius limit, online only when verified |
| `AssistanceVehicle` | Tow truck or service vehicle | type, registration, towCapacityKg, equipment[], photos, insuredUntil, revision | User, StoredFile | provider + registration unique; status | pending, approved, rejected | Plate format, tow capacity needed for towing |
| `AssistanceServiceType` | Services and prices an admin controls | key, name, requiredSkill, needsDestination, pricing, dispatch settings, isActive | – | key unique | – | No service offered without a price |
| `AssistanceRequest` | One call for help | code (`SA…`), customer, contact, serviceType copy, location, landmark, destination?, customerVehicle, photos, isSafe, provider?, vehicle copy, estimate, extras[] {amount, reason, approvedAt}, finalPrice, etaAt, startCode (hidden), history, escalation, revision | Users, AssistanceVehicle, StoredFile | code unique; **one open request per customer (partial unique)**; **one active job per provider (partial unique)**; status + createdAt; `2dsphere` on location | searching, needs_operator, assigned, en_route, arrived, in_progress, loaded, delivered, completed, closed, no_provider, cancelled | Coordinates in the service area. Destination required for towing. Extras need approval |
| `DispatchOffer` | One offer to one helper | request, provider, wave, distanceKm, etaMin, sentAt, expiresAt, respondedAt | AssistanceRequest, User | request + provider + wave unique; provider + status; status + expiresAt | sent, accepted, declined, expired, withdrawn | Accept only while sent and in time |

### 6.5 Vehicle Rental models

| Model | Purpose | Important fields | Relationships | Indexes | Status values | Validation |
| --- | --- | --- | --- | --- | --- | --- |
| `RentalProviderProfile` | Rental business | businessName, licence {number, authority, expiresOn}, branches[] {address, point, hours}, modes (self-drive, chauffeur), organisation?, rating, isSuspended | User unique | verification + suspension; `2dsphere` on branches | unverified, pending, verified, rejected | Self-drive needs a valid rental licence |
| `RentalVehicle` | A vehicle for hire | category, model, year, registration, registrationType, seats, transmission, fuel, features, photos, branch, modes, document expiry dates, deposit, instantBook, revision | RentalProviderProfile, StoredFile | registration unique; status + category + branch; `2dsphere` | draft, pending, approved, rejected, paused, retired | Private registration refused. Hidden when papers expire |
| `RentalRatePlan` | Prices | vehicle or category, mode, hourly, daily, weekly, minimumHours, includedKm, extraKmRate, driverAllowance, seasonal[], validFrom | RentalVehicle | vehicle + validFrom | draft, active, retired | Positive amounts, no overlapping seasons |
| `RentalBlock` | Any period a vehicle is not free | vehicle, startsAt, endsAt, bufferUntil, type (hold, booking, maintenance, manual), booking?, expiresAt? | RentalVehicle, RentalBooking | vehicle + startsAt + endsAt; expiresAt | active, released | End after start. Overlap checked in a locked transaction |
| `RentalBooking` | One rental | code (`SR…`), customer, provider, vehicle copy, mode, chauffeur?, startsAt, endsAt, pickup and return, price breakdown, policy version, deposit {amount, status}, handover and return codes (hidden), history, revision | Users, RentalVehicle, Payment | code unique; customer + createdAt; provider + startsAt; status + endsAt | pending_payment, pending_approval, confirmed, handed_over, overdue, returned, inspected, disputed, closed, cancelled, declined, expired, no_show | Minimum and maximum period, lead time, server price |
| `RenterVerification` | May this person drive? | licence number, classes, expiresOn, dateOfBirth, documents, reviewedBy | User unique | status; licence number | pending, approved, rejected, expired | Valid for the whole rental, correct class |
| `RentalAgreement` | What was agreed | booking, templateVersion, textHash, file, acceptedByCustomerAt, acceptedByProviderAt, addenda[] | RentalBooking, StoredFile | booking unique | draft, accepted, void | Cannot change after acceptance |
| `ConditionRecord` | State at pickup and return | booking, stage, odometer, fuel, photos by angle, marks[], notes, confirmedByBoth | RentalBooking, StoredFile | booking + stage unique | draft, confirmed, disputed | Required angles, return odometer not lower |
| `RentalExtension` | Request for more time | booking, newEndsAt, price, payment?, decidedBy | RentalBooking, Payment | booking + createdAt; one open per booking | requested, approved, paid, declined, expired | Calendar checked again on payment |
| `DamageClaim` | Deduction from the deposit | booking, items[] {description, amount, photos}, customerReply, decision, decidedAmount | RentalBooking, Complaint? | booking; status + createdAt | submitted, accepted, contested, decided, withdrawn | Within the claim window. Evidence required |

---

## 7. API design

All paths start with `/api`.

### 7.1 Existing endpoints [EXISTS]: 121

| Group | Count | Endpoints |
| --- | --- | --- |
| Health | 1 | `GET /health` |
| Auth | 7 | `POST /auth/register/passenger`, `/register/driver`, `/login`, `/admin-pin`, `/refresh`, `/logout`, `/password` |
| Account | 5 | `GET, PATCH /users/me`; `GET, PATCH /users/me/passenger`; `POST /users/me/driver` |
| Rides | 4 | `GET /rides/search`, `/rides/nearby`, `/rides/:id`, `/drivers/:id/reviews` |
| Bookings | 5 | `GET, POST /bookings`; `GET /bookings/:code`; `POST …/cancel`, `…/review` |
| Notifications | 2 | `GET /notifications`; `POST /notifications/read` |
| Uploads | 5 | `POST /uploads/sign`, `/finalize`; `GET /uploads`, `/:id/download`; `DELETE /uploads/:id` |
| Driver | 22 | `/driver/profile`, `/vehicles`, `/documents`, `/verification`, `/rides` (publish, edit, start, complete, cancel), `/requests` (accept, reject, cancel), `/reviews` |
| Admin | 16 | `/admin/stats`, `/audit`, `/drivers`, `/documents`, `/users`, `/rides`, `/bookings` |
| Goods customer | 12 | `GET /goods/categories`; `POST /goods/estimate`; `/goods/bookings` with files, cancel, confirm receipt, quotes, select, complaints |
| Goods driver | 23 | `/driver/goods/profile`, `/availability`, `/verification`, `/vehicles`, `/documents`, `/requests`, `/jobs`, `/files` |
| Goods admin | 19 | `/admin/goods/stats`, `/audit`, `/categories`, `/bookings`, `/providers`, `/vehicles`, `/complaints` |

Socket events: `ride:join`, `ride:leave`, `driver:location` in; `ride:location`, `notification` out.

### 7.2 Proposed shared endpoints [NEW]

| Method and path | Purpose |
| --- | --- |
| `POST /auth/phone/send-code`, `/auth/phone/verify` | Verify a phone |
| `POST /auth/password/forgot`, `/auth/password/reset` | Reset a password |
| `POST /auth/mfa/setup`, `/auth/mfa/verify` | Admin second factor |
| `POST, DELETE /notifications/devices` | Turn push on or off |
| `GET, PATCH /notifications/preferences` | Choices that are really applied |
| `GET /places/search`, `POST /places/route` | Address search and road distance, through our server to protect the key |
| `GET /activity` | Customer's bookings across all services |
| `GET /provider/services`, `POST /provider/enrol` | Services a person offers and can add |
| `POST /reviews`, `GET /reviews?service=&subject=` | Shared reviews |
| `GET, POST /complaints`, `GET /complaints/:id`, `POST …/messages` | Shared complaints. Goods paths keep working |
| `POST /payments`, `GET /payments/:id`, `POST /payments/:id/cash-confirmation` | Pay or record cash |
| `POST /payments/webhook` | Payment provider messages. Signature needed, no login |
| `GET /provider/earnings`, `/provider/payouts`; `PUT /provider/payout-account` | Provider money |
| `POST /safety/sos`, `POST /safety/share` | Safety alert and trip sharing |
| `GET /users/me/export`, `POST /users/me/deletion` | Personal data rights |
| Socket: `tracking:join`, `tracking:leave`, `tracking:update`, `tracking:location` | Tracking for every service |

### 7.3 Proposed Passenger Rides and Goods additions [NEW]

| Method and path | Purpose |
| --- | --- |
| `POST /bookings/:code/complaints` | Ride complaints |
| `GET /admin/drivers/expiring` | Drivers with papers about to lapse |
| `POST /admin/goods/bookings/:code/assign` | Assign a goods job by hand. Optional |

Everything else needed for the Goods screens already exists.

### 7.4 Proposed Vehicle Assistance endpoints [NEW]

| Method and path | Purpose |
| --- | --- |
| `GET /assistance/services?lat=&lng=` | Services and coverage here |
| `POST /assistance/estimate` | Price and likely wait |
| `GET, POST /assistance/requests` | List, or ask for help |
| `GET /assistance/requests/:code` | Status, helper and arrival |
| `POST /assistance/requests/:code/cancel` | Cancel, including an emergency reason |
| `POST /assistance/requests/:code/extras/:id/approve`, `…/decline` | Answer an extra cost |
| `POST /assistance/requests/:code/confirm` | Confirm completion |
| `POST /assistance/requests/:code/escalate` | Ask a person for help |
| `GET, POST, PATCH /provider/assistance/profile` | Provider profile |
| `PUT /provider/assistance/skills`, `POST …/verification` | Skills and approval |
| `GET, POST, PUT, DELETE /provider/assistance/vehicles(/:id)` | Vehicles |
| `GET, POST /provider/assistance/documents` | Papers |
| `PUT /provider/assistance/online`, `/provider/assistance/location` | Go online, send position |
| `GET /provider/assistance/offers`; `POST …/offers/:id/accept`, `…/decline` | Answer offers |
| `GET /provider/assistance/jobs(/:code)` | Jobs |
| `POST /provider/assistance/jobs/:code/status`, `…/extras`, `…/photos`, `…/cancel` | Work through a job |
| `GET /admin/assistance/board`, `/stats`, `/coverage` | Live view and gaps |
| `GET /admin/assistance/requests(/:code)` | Requests |
| `POST /admin/assistance/requests/:code/assign`, `…/cancel`, `…/adjust` | Step in |
| `GET, PATCH /admin/assistance/providers(/:id)` | Verify by skill, suspend |
| `GET, PATCH /admin/assistance/vehicles(/:id)` | Approve vehicles |
| `GET, POST, PATCH /admin/assistance/services(/:key)` | Services, prices, dispatch settings |

### 7.5 Proposed Vehicle Rental endpoints [NEW]

| Method and path | Purpose |
| --- | --- |
| `GET /rentals/search`, `/rentals/vehicles/:id`, `…/:id/calendar` | Find a free vehicle |
| `POST /rentals/quote` | Full price and deposit |
| `GET, POST /rentals/bookings`; `GET …/:code` | Rentals |
| `POST /rentals/bookings/:code/cancel`, `…/extensions` | Cancel or extend |
| `GET, POST /rentals/bookings/:code/agreement` | Read and accept |
| `GET, POST /rentals/bookings/:code/condition/:stage` | Condition at pickup and return |
| `POST /rentals/bookings/:code/claims/:id/respond` | Answer a damage claim |
| `GET, POST /rentals/verification` | Customer's licence check |
| `GET, POST, PATCH /provider/rentals/profile`; `POST …/verification` | Provider profile |
| `GET, POST, PUT, DELETE /provider/rentals/vehicles(/:id)` | Vehicles |
| `GET, PUT /provider/rentals/vehicles/:id/rates` | Prices |
| `GET, POST, DELETE /provider/rentals/vehicles/:id/blocks(/:blockId)` | Calendar |
| `GET /provider/rentals/bookings(/:code)` | Bookings |
| `POST /provider/rentals/bookings/:code/approve`, `…/decline`, `…/handover`, `…/return`, `…/inspect`, `…/cancel` | Work through a rental |
| `POST /provider/rentals/bookings/:code/extensions/:id/decide`, `…/claims` | Extension answer, damage claim |
| `GET, PATCH /admin/rentals/providers(/:id)`, `/vehicles(/:id)`, `/renters(/:id)` | Approvals |
| `GET /admin/rentals/bookings(/:code)`, `/overdue`, `/stats` | Oversight |
| `POST /admin/rentals/bookings/:code/cancel`; `PATCH /admin/rentals/claims/:id` | Decisions |
| `GET, POST /admin/rentals/agreement-templates` | Agreement versions |

### 7.6 Proposed central admin endpoints [NEW]

`/admin/providers`, `/admin/complaints`, `/admin/payments`, `/admin/refunds`, `/admin/payouts`, `/admin/policies`, `/admin/settings`, `/admin/reports/:name`, `/admin/team`, `/admin/jobs/failed`.

### 7.7 Rules for all new endpoints

- Input checked by Zod. Body, path and query each have a schema.
- Every lookup includes the owner, so another user's code returns "not found".
- Payment, booking and offer requests accept an `Idempotency-Key`, so a repeated tap has no second effect.
- Lists are paged. Current ride lists stop at fixed limits.
- Separate rate limits for codes, location updates and emergency requests.
- Additive changes only. If a breaking change is needed, use `/api/v2` for that route.

---

## 8. Admin dashboard architecture

The current five-item menu cannot hold this. Use a grouped side menu on desktop and a drawer on phones. Show only sections the admin has permission for.

| Section | Shared or specific | Contents | State |
| --- | --- | --- | --- |
| **Overview** | Shared | Work waiting per service: approvals, disputes, stuck jobs, failed payments | [PARTIAL] |
| **Passenger Rides** | Specific | Rides, bookings, cancel | [EXISTS] |
| **Goods Transport** | Specific | Jobs, categories and prices | API only |
| **Vehicle Assistance** | Specific | Live dispatch board, requests, coverage | [NEW] |
| **Vehicle Rental** | Specific | Bookings, calendar, overdue, claims | [NEW] |
| **Customer Management** | Shared | One page per person with activity in every service | [PARTIAL] |
| **Provider Management** | Shared shell, separate approvals | One person, one tab per service, each with its own status | Drivers only |
| **Vehicle Management** | Shared search, separate records | Search by number plate across services, expiring papers | Inside driver page |
| **Document Verification** | Shared queue | Filter by service, oldest first, claim an item | Inside driver page |
| **Payments and Transactions** | Shared | Payments, refunds, payouts, reconciliation, ledger | [NEW] |
| **Complaints and Disputes** | Shared queue, separate outcomes | Assign, reply, decide, deadline | Goods API only |
| **Pricing and Commission** | Shared policy, separate price forms | Versions, start dates, preview of the effect | Goods API only |
| **Analytics and Reports** | Shared frame, separate measures | Demand, completion, cancellation, wait time, use, income | Counts only |
| **Audit Logs** | Shared | Filter by admin, service, person and date | [PARTIAL] |
| **Platform Settings** | Shared | Services on or off by area, support contacts, limits, admin team | [NEW] |

**Actions that need a reason and an audit entry:** suspension, rejection, cancellation, refund, price change, manual assignment, document access.
**Actions that need a second person:** large refunds, payout account changes, new super admins.

---

## 9. User roles and permissions

### 9.1 Model

```
Role        broad area        passenger (= customer) · driver · provider [NEW] · admin
Capability  may do this work  verified, unsuspended profile in that service
Permission  admin duties      AdminAccess.permissions [NEW]
Ownership   this record       every query includes the owner
```

- Keep `passenger` as the stored name to avoid changing data. Show "Customer" on screen.
- `driver` stays for rides and goods. `provider` is for mechanics and rental businesses who may not drive.
- **Never grant work by role alone.** Check the profile, as `requireProvider` does for goods.

### 9.2 Who can do what

| Action | Customer | Provider (own service) | Support | Verifier | Dispatcher | Finance | Super admin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Book any service | ✔ | ✔ as customer | | | | | |
| Offer a service | | ✔ when verified | | | | | |
| See own bookings and money | ✔ | ✔ | | | | | |
| See any booking | | | ✔ | | ✔ assistance | ✔ | ✔ |
| Open identity documents | Own | Own | | ✔ logged | | | ✔ logged |
| Approve providers and vehicles | | | | ✔ | | | ✔ |
| Assign assistance jobs | | | | | ✔ | | ✔ |
| Handle complaints | Own | Own | ✔ | | | | ✔ |
| Request a refund | ✔ | | ✔ | | | ✔ | ✔ |
| Approve a refund or payout | | | | | | ✔ | ✔ |
| Change prices or commission | | | | | | ✔ | ✔ |
| Suspend an account | | | | | | | ✔ |
| Manage admins and settings | | | | | | | ✔ |

### 9.3 Admin security

Each admin gets a personal account and a second factor. The shared PIN is removed. Sensitive actions ask for the password again. Admin sessions are shorter. Existing admins become super admins on the change-over day, so nobody is locked out.

---

## 10. Phased roadmap

### 10.1 Changes to the proposed phases

The 11 phases are kept with their numbers. Four short stages are added:

| Added | When | Why |
| --- | --- | --- |
| **Phase 0: Safeguard** | Now | Goods exists only on one computer, and pushing to the deployed branch publishes automatically |
| **Foundation A: Trust and alerts** | After Phase 2 | Goods cannot launch if drivers never hear about jobs, phones are unverified and admins share a PIN |
| **Foundation B: Location** | Before Phase 4 | Assistance dispatch cannot be built on six fixed towns |
| **Foundation C: Payments** | Before Phase 7 | Deposits, refunds and extensions cannot wait for Phase 10 |

Phase 10 then **unifies** payments and reports across services instead of starting them. A security and load check happens before **each** launch. Phase 11 is the final full review, not the first one.

Size is relative: S, M, L, XL.

### Phase 0: Safeguard the work · S

| | |
| --- | --- |
| Frontend | None |
| Backend | None in behaviour. Checks run automatically on each proposed change |
| Database | A separate staging database. Local `.env` no longer points at Atlas |
| API integration | Staging web app connected to staging API |
| Testing | All existing server and client tests pass in the automated checks |
| Dependencies | Your permission to commit to a **new branch**. Hosting access |
| Completion | Goods saved on a remote branch. Staging works. Production backup restored once as a test. Legal questions sent (12.3) |
| Risks | A push to the deployed branch goes live. Use a branch and turn off automatic deployment until staging exists |

### Phase 1: Finish Passenger Rides · M

| | |
| --- | --- |
| Frontend | Fix phone overflow, blank document tab and activity page crash. Add review form, error boundary, ride complaint form |
| Backend | Recheck licence, insurance and permit validity. Require them for new drivers. Handle open work when a user is suspended |
| Database | Validity dates on driver records. Optional complaint fields |
| API integration | Existing review endpoint. New ride complaint endpoint |
| Testing | Regression tests for all ride flows. Browser checks at phone, tablet and desktop sizes. Real GPS and real upload tests |
| Dependencies | Phase 0. A decision on permits |
| Completion | No open High finding for rides. Every ride flow passes in a browser |
| Risks | New document rules could stop current drivers. Give notice and a grace period |

### Phase 2: Goods frontend · L

Order inside the phase matters:

| | |
| --- | --- |
| Frontend | **2A Admin:** providers, vehicles, documents, prices, jobs, complaints. **2B Customer:** request, price, quotes, booking page, receipt. **2C Driver:** requests, quotes, jobs, proof. **2D** Service switcher and new menu |
| Backend | Notifications for every goods event. Correct the broken link. Decide and enforce the overlap rule |
| Database | None expected, except notification kinds |
| API integration | 54 existing endpoints |
| Testing | Component tests for each form. Browser run of a full job in both price modes |
| Dependencies | Phase 1 menu and activity fixes |
| Completion | One job goes from registration to receipt using screens only |
| Risks | 2A first, because nothing can be tested for real without approvals and prices |

### Foundation A: Trust and alerts · L

| | |
| --- | --- |
| Frontend | Phone code and password reset screens. Push permission request. Notification choices. Admin team and second factor |
| Backend | SMS and push providers. Job runner. Admin permissions. Personal admin accounts, PIN removed |
| Database | `PhoneCode`, `PushSubscription`, `NotificationDelivery`, `Job`, `AdminAccess`, `PlatformSetting`, `ConsentRecord` |
| API integration | Phone, password, device and preference endpoints |
| Testing | Codes expire and lock. Jobs run once. Each admin permission allowed and denied |
| Dependencies | SMS registration and sender approval **[VERIFY]**, which can take time. Start early |
| Completion | A driver with a closed app receives a job alert. Expired requests close by themselves. No shared admin login |
| Risks | iPhones allow web push only after the app is added to the home screen. SMS costs and abuse |

### Phase 3: Goods testing and launch readiness · M

| | |
| --- | --- |
| Frontend | Fixes, empty and error states, Malayalam for goods screens, help pages |
| Backend | Cash recording by both sides. Goods reviews |
| Database | `ServiceReview`. Redesigned `Payment`, cash only |
| API integration | Reviews, complaints and cash confirmation |
| Testing | Two drivers accepting together. Lost connection. Real devices. Load and security checks |
| Dependencies | Phase 2, Foundation A, goods legal answers, approved prices |
| Completion | Small invited pilot in one district meets agreed targets for completion and complaints |
| Risks | Too few drivers. Loading disputes. Goods damage without clear liability terms |

### Foundation B: Location · L

| | |
| --- | --- |
| Frontend | Real map, address search, pin picker. Tracking for goods |
| Backend | Map provider behind one interface. General tracking. Redis if a second server is needed |
| Database | `TrackingSession`. Saved free addresses |
| API integration | Places, route and tracking events |
| Testing | Access checks on tracking. Provider failure falls back safely. Ride tracking unchanged |
| Dependencies | Map provider choice, cost and terms |
| Completion | A price and arrival time between any two points in the service area. Live goods job on a map |
| Risks | Map cost grows with use. Cache where terms allow and set a spending limit |

### Phase 4: Assistance backend and provider workflows · L

| | |
| --- | --- |
| Frontend | None, except test tools |
| Backend | Profile, skills, vehicles, services, prices, request states, dispatch waves, escalation, extras |
| Database | Five assistance models. Document and file extensions |
| API integration | Contracts agreed for Phase 5 |
| Testing | Two helpers accept together. No helper. Helper disappears. Server restarts during a search. Clash with ride or goods work |
| Dependencies | Foundations A and B |
| Completion | A simulated request always ends in assignment or a human alert, never in silence |
| Risks | Dispatch settings are guesses until the pilot. Keep them adjustable |

### Phase 5: Assistance frontend · L

| | |
| --- | --- |
| Frontend | Customer help flow and live screen. Provider offers and jobs. Admin dispatch board |
| Backend | Adjustments found while building |
| Database | None expected |
| API integration | All assistance endpoints, tracking and push |
| Testing | One-handed use, poor signal, refused location, screen readers, large text |
| Dependencies | Phase 4. Decision on a native provider app |
| Completion | A full job on real phones outdoors, including towing |
| Risks | Background location limits of web apps. This may add a native app project |

### Phase 6: Assistance integration, testing and pilot · M

| | |
| --- | --- |
| Frontend | Fixes from trials |
| Backend | Dispatch tuning, alarms, support tools |
| Database | Index checks with realistic data |
| API integration | SMS fallback and phone support |
| Testing | Drills with real helpers, day and night. Load, security and failure tests |
| Dependencies | Signed-up helpers in one area. People on duty for escalations |
| Completion | Pilot meets agreed targets for answer time and arrival. Every escalation reached a person |
| Risks | **Launching without enough helpers damages trust.** Launch by area and hours, never state-wide at once |

### Foundation C: Payments · XL

| | |
| --- | --- |
| Frontend | Checkout, receipts, refund status, provider earnings and payout account |
| Backend | Payment provider with marketplace settlement, webhooks, refunds, ledger, payouts, commission, reconciliation |
| Database | `Payment` fields, `Refund`, `LedgerEntry`, `PayoutAccount`, `Payout`, `WebhookEvent`, `ServicePolicy` |
| API integration | Sandbox first, then small real payments in Assistance or Goods |
| Testing | Repeated, late and missing webhooks. Partial refund. Failed payout. Ledger always balances |
| Dependencies | Registered business, provider approval, tax advice **[VERIFY]** |
| Completion | A week of daily reconciliation with no unexplained difference |
| Risks | Holding customers' money directly may need authorisation. Use an authorised provider |

### Phase 7: Rental backend and provider workflows · XL

| | |
| --- | --- |
| Frontend | None, except test tools |
| Backend | Calendar, prices, booking states, deposits, agreements, condition records, extensions, claims, overdue timers |
| Database | Ten rental models |
| API integration | Contracts agreed for Phase 8. Payments and Assistance connected |
| Testing | Simultaneous bookings, midnight and month boundaries, extension clashes, deposit deductions, expired papers |
| Dependencies | Foundation C. **A written legal opinion on the rental model** |
| Completion | No double booking in repeated parallel tests. Every rupee in a test rental is explained |
| Risks | Law may limit self-drive. Build chauffeur-driven first and keep self-drive switched off |

### Phase 8: Rental frontend · XL

| | |
| --- | --- |
| Frontend | Search and calendar, checkout, licence check, agreement, guided photos, extensions, closing bill. Provider fleet and calendar. Admin approvals, overdue and claims |
| Backend | Adjustments |
| Database | None expected |
| API integration | All rental endpoints |
| Testing | Photo capture on basic phones, interrupted upload, price clarity, accessibility |
| Dependencies | Phase 7 |
| Completion | Full rental with an extension and a disputed deduction, by screens only |
| Risks | Pickup takes too long. Time it with real people |

### Phase 9: Rental integration, testing and pilot · M

| | |
| --- | --- |
| Frontend | Fixes |
| Backend | Reminder and overdue tuning |
| Database | Index and archive review |
| API integration | Breakdown during a rental creates an assistance request |
| Testing | Real rentals with one or two operators. Dispute drill. Security and load checks |
| Dependencies | Licensed operators, insurance terms, approved agreement |
| Completion | Pilot rentals closed with correct deposits and no unresolved dispute |
| Risks | Theft, accidents, traffic fines after return. Agree procedures first |

### Phase 10: Unify and improve · L

| | |
| --- | --- |
| Frontend | One activity list, one provider home, full admin reports, Malayalam and Hindi everywhere |
| Backend | Online payment for rides and goods. Cross-service reports. Fraud signals. Automatic retention |
| Database | Daily summary collections for reports. Archive old records |
| API integration | Activity, reports and policy endpoints |
| Testing | Reports match the ledger. Translations checked by native readers |
| Dependencies | All services live or in pilot |
| Completion | One view of every customer, provider and rupee |
| Risks | Temptation to merge booking models. Do not |

### Phase 11: Full testing, audit, performance and launch · L

| | |
| --- | --- |
| Frontend | Speed, accessibility and device review |
| Backend | Independent security test. Recovery exercise. Monitoring and alarms |
| Database | Slow query review. Restore test |
| API integration | Failure tests for payment, SMS, map and file providers |
| Testing | End-to-end for all services and all combinations of roles |
| Dependencies | Phase 10, licences in place, support team trained |
| Completion | No open critical or high finding. Restore proven. Legal sign-off recorded |
| Risks | Treating this as the first security check. Each earlier launch needs its own |

---

## 11. Risks and dependencies

### 11.1 Risk register

| Risk | Likelihood | Impact | Response |
| --- | --- | --- | --- |
| Uncommitted Goods work is lost | Medium | Very high | Phase 0 now |
| Aggregator licence is needed and missing | High | Very high | Legal advice before any public growth |
| Self-drive rental model is not lawful | High | High | Licensed operators only. Chauffeur-driven first |
| Stranded customer gets no help | Medium | Very high | Escalation to a person, honest wait times, 112 shown, launch by area |
| Too few providers | High | High | One district at a time. Recruit before launch |
| Provider app cannot send location in the background | High | High | Test early in Foundation B. Budget for a native app |
| Shared admin PIN is misused | Medium | High | Remove in Foundation A, or sooner |
| Personal document leak | Low | Very high | Permissions, access log, short links, less collection |
| Payment or ledger error | Medium | High | Append-only ledger, daily reconciliation, small start |
| Four services at once overstretch the team | High | High | Finish and pilot one before starting the next |
| A shared change breaks Rides | Medium | High | Add rather than edit. Full regression tests each time |

### 11.2 Dependencies between parts

```
Phase 0 ─► 1 ─► 2 ─► Foundation A ─► 3 (Goods pilot)
                          └─► Foundation B ─► 4 ─► 5 ─► 6 (Assistance pilot)
                                    Foundation C ─► 7 ─► 8 ─► 9 (Rental pilot) ─► 10 ─► 11
Legal advice ─────► affects 1, 3, 4, C and 7
```

### 11.3 Outside services needed

SMS, push, maps and routing, payments with marketplace settlement, error monitoring, and later identity checks. Put each behind one small internal interface so it can be replaced. No supplier is recommended here, because prices and terms should be compared when needed.

### 11.4 Fraud prevention

| Service | Pattern | Control |
| --- | --- | --- |
| All | Fake or repeated accounts | Phone verification, one licence per account, device and payout-account signals |
| All | Deals moved outside the app | Contact details hidden until assignment, useful protection for in-app jobs |
| Rides | Fake bookings that block seats | Limits, cancellation record |
| Goods | False damage or delivery claims | Photos at pickup and delivery, delivery code |
| Assistance | Inflated extras, staged jobs | Approval in the app, arrival by location, start code |
| Rental | False identity, invented damage, theft | Licence check, locked photos, deposit, operator tracking with notice |
| Payments | Refund and payout abuse | Second approval, waiting time after changing a payout account |
| Reviews | Fake ratings | Completed bookings only |

### 11.5 Location privacy

Ask only when needed and explain why. Keep provider search position separate from job tracking. Share only during a job and only with its people. Keep the latest point, not a full trail, unless a dispute or law needs more. Show the provider clearly when location is on. Delete on a schedule.

Today the last driver position stays on `DriverProfile` after a ride. It should be cleared.

### 11.6 Scaling

| Stage | Limit in the current design | Action |
| --- | --- | --- |
| Now to pilots | One server is enough | Add monitoring |
| Second server | Rate limits and socket rooms live in memory. Jobs could run twice | Redis for both. Locks on jobs |
| Many live vehicles | A database read and write for each GPS point | Keep live points in Redis, save occasionally |
| Large history | Growing lists and reports | Paging everywhere, daily summaries, archive |
| Many regions | Six fixed towns | Service areas as data |

---

## 12. Kerala and India considerations

> **This is not legal advice.** It lists questions raised by public sources, many of them secondary. Laws and state rules change. Everything here is **[VERIFY]** before launch.

### 12.1 Topics by service

| Topic | What public sources indicate | Effect on SeatGo |
| --- | --- | --- |
| **Aggregator licence** | Central [2025 guidelines](https://www.scconline.com/blog/post/2025/07/04/motor-vehicle-aggregators-guidelines-pricing-safety-morth-india-2025/) under the Motor Vehicles Act guide state licensing: fees, driver training, insurance, fare limits, cancellation fee cap. Uber [reported receiving a Kerala licence](https://expressnews.asia/2026/03/good-news-for-riders-drivers-uber-awarded-aggregator-license-in-kerala/) in March 2026 | **Could apply to Rides today.** Ask whether it also covers Goods, Assistance and Rental |
| **Driver share** | Drivers using their own vehicle [receive at least 80%](https://autocarpro.in/news/gadkari-urges-states-to-adopt-2025-aggregator-rules-highlights-80-percent-fare-share-136590) of the fare under the central guidelines | Limits commission. Do not fix rates before advice |
| **Private cars for passengers** | Kerala officials treat paid trips in private vehicles [as a permit violation](https://www.kalakaumudi.com/kerala/unauthorized-riding-in-private-vehicles-motor-vehicles-department-takes-action-against-36-vehicles-12185257). Genuine cost sharing is [disputed](https://www.business-standard.com/industry/news/carpooling-indian-laws-blablacar-mobility-insurance-126070300291_1.html) | Require proof of the right permit. Ask whether **selling individual seats** fits a taxi's permit |
| **Self-drive rental** | [Rent a Cab Scheme, 1989](https://www.aptransport.org/html/pdf/rent_a_cab_scheme_1989.pdf): a licence and at least 50 cabs. Kerala reports say only [black-plate vehicles](https://www.onmanorama.com/news/kerala/2026/08/14/rental-car-scams-avoid.html) may be rented. The state announced [action against private-car rental platforms](https://www.onmanorama.com/news/kerala/2024/12/14/rent-a-car-service-zoomcar-illegal-crackdown-minister-ganesh-kumar.html) | Licensed operators only. Confirm whether the scheme has changed and how the platform itself is classed |
| **Chauffeur-driven, tempo travellers** | Not researched in detail | Confirm permits, passenger limits and interstate tax |
| **Goods carriers** | [Carriage by Road Act, 2007](https://www.indiacode.nic.in/bitstream/123456789/2043/1/A200741.pdf): a common carrier must be registered. Amended in 2026 | Ask whether SeatGo or its drivers are common carriers. Confirm goods permits, e-way bill duties and liability limits |
| **Loading and unloading** | Kerala has a [headload workers law](https://prsindia.org/files/bills_acts/acts_states/kerala/1980/1980KERALA20.pdf) and a [2002 loading law](https://prsindia.org/files/bills_acts/acts_states/kerala/2002/2002KERALA10.pdf). The High Court [ruled "gawking charges" illegal](https://www.livelaw.in/news-updates/kerala-high-court-nokkukooli-gawking-charges-illegal-unconstitutional-headload-workers-act-188086) | Check that drivers may load goods in each area before selling loading help |
| **Towing** | Nothing reliable found | Confirm vehicle class, permits, insurance for the towed vehicle and police rules after accidents |
| **Fuel** | Rules allow regulated [doorstep diesel](https://www.Iocl.Com/download/DDD_Policy_20.02_2020_for_Portal.pdf). No confirmation found for petrol | **Do not offer fuel** until confirmed in writing |

### 12.2 Topics for the whole platform

| Topic | What public sources indicate | Effect on SeatGo |
| --- | --- | --- |
| **Personal data** | Most duties under the DPDP Rules are [scheduled for May 2027](https://www.legal500.com/intelligence/india/privacy/dpdp-act-and-rules-a-ticking-compliance-timeline): notice, consent, security, breach reporting | Falls inside this roadmap. Build consent, export and deletion now |
| **Holding payments** | RBI's [2025 directions](https://rbi.org.in/Scripts/BS_ViewMasDirections.aspx?Id=12896) cover payment aggregators and escrow. The page was updated in 2026 | Use an authorised provider with marketplace settlement. Confirm deposit handling |
| **GST** | The platform itself can owe GST on some app-booked services. The treatment of [local delivery is unsettled](https://www.business-standard.com/industry/news/ecommerce-logistics-gst-clarity-needed-delivery-gta-rules-125111302189_1.html) | Tax adviser to classify each service before invoices are built |
| **Income tax deduction** | E-commerce deduction moved to [section 393 of the new Act](https://blog.tdsman.com/2026/11/tds-on-e-commerce-transactions-section-3931-194o/) from April 2026, reported at 0.1% | Payouts must support deductions and certificates |
| **Consumer rules** | A grievance officer must [acknowledge within 48 hours and resolve within a month](https://nyaaya.org/legal-explainer/consumer-complaints-against-e-commerce-platforms/) | Complaint deadlines and a named officer |
| **Gig workers** | Aggregators may owe [1–2% of turnover](https://www.fisherphillips.com/news-insights/indias-new-labor-codes-extend-social-security-coverage-to-gig-workers.html), with a cap, and must register workers | Confirm which services and sizes are covered |
| **Agreements** | Not researched | Confirm electronic acceptance and stamp duty for rentals |
| **Insurance** | Aggregator guidelines mention passenger, health and term cover | Ask an insurer about each service, including goods and vehicles in care |
| **SMS and calls** | Not researched | Confirm sender and template registration |
| **Identity checks** | Not researched | Use lawful official channels. Avoid collecting Aadhaar numbers without advice |

### 12.3 Questions for the lawyer and tax adviser now

1. Does SeatGo need an aggregator licence in Kerala for the current ride service? Which policy version applies?
2. May a taxi sell individual seats between towns? On which permit?
3. Which documents must SeatGo check, and how often?
4. Can SeatGo list self-drive vehicles owned by others? Only from licensed operators? With how many vehicles?
5. Is SeatGo a common carrier or an intermediary for goods?
6. May drivers load and unload in each district?
7. What does a towing or roadside helper need? Is petrol assistance possible at all?
8. How are commission, GST, deductions and deposits treated in each service?
9. Which terms, liability limits and insurance are needed for each service?

### 12.4 Local operation

- Malayalam first for providers and safety messages, checked by native readers.
- Weak signal in hill areas: small pages, retry, SMS fallback and phone booking support.
- Monsoon and festival peaks affect assistance demand and rental prices.
- UPI and cash will both matter.
- Landmarks matter as much as addresses.

---

## 13. Recommended development order

| Step | Work | Why now |
| --- | --- | --- |
| 1 | Phase 0: save Goods on a branch, staging, separate local database | Removes the largest avoidable risk |
| 2 | Send the legal and tax questions | Long wait, and the answers shape scope |
| 3 | Phase 1: fix rides, enforce driver papers | Safety and trust |
| 4 | Phase 2A: goods admin screens | Unlocks everything else in goods |
| 5 | Phases 2B–2D: goods customer and driver screens | Uses finished backend |
| 6 | Foundation A: alerts, timers, phone codes, admin access | Needed by goods and by all later services |
| 7 | Phase 3: goods pilot in one district | First new income and real learning |
| 8 | Foundation B: maps and tracking | Needed for dispatch |
| 9 | Phases 4–6: assistance pilot in one area | Reuses alerts, maps and goods patterns |
| 10 | Foundation C: payments | Needed for deposits |
| 11 | Phases 7–9: rental, chauffeur-driven first | Highest cost and legal risk, so last |
| 12 | Phases 10–11: unify, final audit, wide launch | |

Foundation C can start earlier, in parallel with Phases 5 and 6, if there are enough people.

**Stop points.** Do not begin the next service until the previous pilot meets its targets.

---

## 14. Final recommendations

1. **Protect the Goods work first.** It is finished backend value that exists in one place.
2. **Keep one account and give each service its own provider profile.** The goods code already proves the pattern.
3. **Keep four booking workflows.** Share conventions, not one table.
4. **Do not start Assistance until alerts, timers and maps work.** Without them it would fail people in trouble.
5. **Do not start Rental until payments work and a lawyer has answered.** Begin with licensed operators and drivers included.
6. **Replace the admin PIN with personal accounts soon.** An audit log is worth little without it.
7. **Require and recheck permits, insurance and licences.** This is the most serious gap in the live ride service.
8. **Launch small.** One district, one service, measured targets.
9. **Avoid big technical changes.** No microservices, no shared booking table, no vehicle registry for now.
10. **Leave fuel delivery and private-car rental out** until there is written legal confirmation.

**Decisions needed from you**

| Decision | Recommended answer |
| --- | --- |
| Save Goods on a new branch? | Yes, before anything else |
| May a goods driver hold overlapping jobs? | One active job to start with. Allow part loads later |
| Require insurance and permit for taxi drivers? | Yes, with notice to existing drivers |
| Order of Assistance and Rental? | Assistance first |
| Native app for assistance providers? | Decide after a location test in Foundation B |
| Rental scope at launch? | Chauffeur-driven, plus licensed self-drive operators if confirmed |

---

## 15. Closing summary

**Already available**
- One account and login, roles, sessions and account suspension.
- A working passenger ride service with search, booking, live location and admin.
- A complete, tested goods backend with 54 endpoints, and goods provider registration screens.
- Safe document storage, in-app notifications, live updates, transactions and an audit log.

**Needs to be built**
- Goods screens for customers, drivers and admins.
- Shared: push and SMS, timed jobs, phone verification, password reset, admin permissions, maps, payments, reviews, disputes, reports.
- All of Vehicle Assistance and all of Vehicle Rental.

**Build next**
1. Save the Goods work on a branch and set up staging.
2. Fix the ride issues and enforce driver papers.
3. Build the goods admin screens, then customer and driver screens.

**Essential architecture changes before expansion**

| Before | Change |
| --- | --- |
| Any launch | Staging and automated checks. Personal admin accounts with permissions. Verified phones. Document validity checks |
| Goods launch | Alerts that reach a closed app. Timed jobs. Goods notifications. Overlap rule |
| Assistance | Real maps and distances. General tracking. Cross-service availability check. Human escalation. `provider` role |
| Rental | Payments, refunds, deposits and ledger. Calendar locking. Written legal confirmation |
| A second server | Redis for live connections and rate limits. Job locks |

---

### Audit limits

- Findings come from reading the current source. No tests were run, no server was started and no database was contacted for this report. The figure of 134 server tests is a count of the test cases in the source.
- Production data, hosting settings and environment values were not inspected.
- The official text of the 2025 aggregator guidelines could not be downloaded, so those points rely on secondary sources.
- Topics marked "Not researched" or "Nothing reliable found" are open questions, not clearances.
