# SeatGo: Vehicle Rental frontend status

30 December 2026, branch `goods2`. Not committed, pushed or deployed. `server/**` is unchanged.

**The screens are built. The service is not usable, because its API does not exist.** Until `VITE_RENTAL_API=on` is set, every page says that the service is not open and sends nothing. The home page does not show the service either.

Only hire **with a chauffeur** is offered. Vehicles without one are hidden, and there is no switch for self-drive.

## Screens and addresses

Customer pages need the `passenger` role. Operator pages need it too, plus an operator profile that the API confirms. Admin pages need `admin`.

| Address | Screen |
|---|---|
| `/rental` | Search and the categories from the API |
| `/rental/search` | Results with filters. The search is in the address |
| `/rental/vehicles/:vehicleId` | Photos, details, operator, chauffeur, terms, price, ratings |
| `/rental/vehicles/:vehicleId/book` | 7 steps: dates, chauffeur, trip, details, documents, terms, price |
| `/rental/bookings/:code/pay` | Rent and deposit, then the payment provider's own page |
| `/rental/bookings`, `/rental/bookings/:code` | Upcoming, active, past; condition reports, more time, claims, payments, refund, ratings, complaint, cancellation |
| `/rental/verification` | Only the details and documents that the API asks for |
| `/rental/operator`, `/register`, `/profile`, `/verification` | Overview, registration, licences |
| `/rental/operator/vehicles`, `/new`, `/:vehicleId` | Fleet, papers, rates and packages |
| `/rental/operator/calendar` | Bookings, holds, blocked times |
| `/rental/operator/bookings`, `/:code` | Requests, handover, return, damage |
| `/rental/operator/finance` | Earnings, settlements, transactions |
| `/admin/rentals` | Numbers and report for a period |
| `/admin/rentals/operators`, `/vehicles`, `/renters` and details | Verification and suspension |
| `/admin/rentals/bookings`, `/:code`, `/claims` | Bookings, evidence, damage decisions |
| `/admin/rentals/payments`, `/refunds`, `/complaints`, `/settings`, `/activity` | Money records, cases, categories, terms, rules, audit |

## Workflows with tests

Against simulated API answers, through the real pages, sign-in function and role checks:

- Customer: search with date checks and filters; vehicle details; booking up to the payment page; vehicle taken meanwhile; unverified, waiting, verified and rejected states; asking for more time.
- Operator: accepting a request; condition report, handover, return and check; a blocked time that overlaps.
- Admin: deciding a damage claim within the claim and the deposit; customers kept out.
- A payment address without `https` is refused.

**Only checked for loading and layout, not step by step:** operator registration, vehicle, rates and package forms, reporting damage, the customer's answers to condition reports and claims, approving an extension, refund and verification decisions, settings, cancellation, complaints and ratings.

## Test results (30 December 2026)

| Check | Result |
|---|---|
| All frontend tests | 206 of 206 pass, 14 files |
| Routes and roles (both services) | 70 pass: every page with sample data, closed state, guests, wrong role, ended session, offline |
| Workflows | Assistance 17 pass, Rental 12 pass |
| TypeScript, ESLint | No errors |
| Production build | Passes. Contains no sample data. The main file is 640 kB (it was 633 kB), still above the 500 kB advice |
| Chrome at 360, 768 and 1280 px, sample data | 57 addresses of both services: no overflow, no console errors |
| Older services in Chrome, temporary local database | Goods customer and admin pass. Rides: one failure that was there before, `/driver/profile` is 11 px too wide on phones |

Server tests were not run, because no server file changed.

## Changes to shared code

- Goods pages for customers are now brown instead of green, so that each service has its own colour. Rides, the menu, sign-in and the profile stay green.
- The goods card on the home page has a new look and the same link. The admin overview has two new links.
- `SelectField` can show a hint and an error. The photo picker accepts more upload purposes.
- Notifications know two new kinds, and live updates also reload the two new services.
- New packages: `zod` (form rules), `leaflet` (maps, downloaded only on pages with a map), `@types/leaflet` (development).

## Looking at the screens without an API

Start the client with `VITE_SERVICE_SAMPLES=on` and `npm run dev`. A banner says that the data is not real. A production build ignores the setting.

## Known limitations

- Nothing has run against a real API. Field names may change when it is built.
- No payment provider exists. The payment screen ends at the link that the API must supply.
- The check for overlapping times in the browser is a convenience. Only the backend can prevent double bookings.
- The booking form is lost when the page is reloaded before it is sent.
- Terms, documents, prices, commission and cancellation rules are not filled in. They need a legal and a business decision.

## Needed from the backend

Endpoints, a conflict-safe calendar, payments with deposits and refunds, a job scheduler, verification, new upload purposes and the notification kind `rental`. Details: `SEATGO_ASSISTANCE_RENTAL_API_REQUIREMENTS.md`.

## Remaining frontend work

- Connect and test with the real API and a payment provider's test mode.
- Tests for the workflows named above.
- Self-drive, only after legal approval.
