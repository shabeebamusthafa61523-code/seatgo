# SeatGo: Vehicle Assistance frontend status

30 December 2026, branch `goods2`. Not committed, pushed or deployed. `server/**` is unchanged.

**The screens are built. The service is not usable, because its API does not exist.** Until `VITE_ASSISTANCE_API=on` is set, every page says that the service is not open, sends nothing, and customers still see the 112 button. The home page does not show the service either.

## Screens and addresses

Customer pages need the `passenger` role. Provider pages need it too, plus a provider profile that the API confirms. Admin pages need `admin`.

| Address | Screen |
|---|---|
| `/assistance` | Services, position or map pin, saved vehicles, open and earlier requests |
| `/assistance/new` | Request in 7 steps: help, vehicle, place, photos, problem, contact, check and send |
| `/assistance/requests`, `/assistance/requests/:code` | List; live request with search progress, quote, start code, map, extra charges, confirmation, rating, complaint, cancellation |
| `/assistance/provider` | Online switch, offers with countdown, active job, totals |
| `/assistance/provider/register`, `/profile` | Registration and profile |
| `/assistance/provider/verification` | Status of each skill, documents, sending again, history |
| `/assistance/provider/vehicles`, `/new`, `/:vehicleId` | Vehicles, equipment, photos, papers |
| `/assistance/provider/jobs`, `/jobs/:code` | Jobs; directions, arrival, start code, extra charges, photos, completion |
| `/assistance/provider/earnings` | Earnings and ratings |
| `/admin/assistance` | Numbers and report for a period |
| `/admin/assistance/board` | Live dispatch: map, rounds, offers, failures, manual assignment |
| `/admin/assistance/requests`, `/:code` | All requests; details, offers, evidence, price correction, cancellation |
| `/admin/assistance/providers`, `/:providerId` | Skill, document and vehicle decisions, suspension, performance |
| `/admin/assistance/complaints`, `/refunds`, `/settings`, `/activity` | Cases, refund records, services and prices, areas, rules, audit |

## Workflows with tests

Against simulated API answers, through the real pages, sign-in function and role checks:

- Customer: request with service, vehicle, place and contact; refused and imprecise position; lost answer; no skipping of steps; approving an extra charge with old and new total; confirming and rating.
- Provider: invitation to register; offer without private details; quote; offer taken by someone else; towing job from departure to completion with a wrong and a right start code; no completion while a charge waits.
- Admin: assigning a provider to an escalated request; customers kept out.
- Fuel delivery stays hidden even when the API sends it.

**Only checked for loading and layout, not step by step:** provider registration, skills, vehicle and document forms, provider photos, all other admin decisions, complaints, cancellation, the customer's answer to a quote.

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
- A provider's position is sent only while the page is open. A phone in a pocket sends nothing.
- New offers appear only in an open page. Web Push or SMS is needed before opening the service.
- A real phone position, a real upload with the new purposes and calls were not tested.
- Map pictures come from OpenStreetMap's public server. Set `VITE_MAP_TILES` to a proper provider before going live.
- Refund records can only be read. No money is moved.

## Needed from the backend

Endpoints, dispatch with rounds and escalation, a job scheduler, Web Push or SMS, new upload purposes and the notification kind `assistance`. Details: `SEATGO_ASSISTANCE_RENTAL_API_REQUIREMENTS.md`.

## Remaining frontend work

- Connect and test with the real API.
- Tests for the workflows named above.
- Browser permission and service worker for Web Push, once the backend supports it.
- Real prices, support number and areas have to be entered by SeatGo.
