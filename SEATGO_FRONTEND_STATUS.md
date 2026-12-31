# SeatGo frontend status

30 December 2026, branch `main` at `72c4a4a` plus uncommitted work.

Based on reading the source in `client/src`, running the client checks, and opening every route in Chrome
against the real API on a temporary local MongoDB. Atlas was not used. Only this file was added.

| Status | Meaning here |
| --- | --- |
| COMPLETED | The screen works with the real API. Gaps in testing are listed in sections 9 and 11. |
| PARTIALLY COMPLETED | Works, but something named is missing or broken |
| UI ONLY | On screen, with nothing real behind it |
| NOT STARTED | No frontend code |
| BLOCKED | Cannot be finished until something else exists |

## 1. Overall status: PARTIALLY COMPLETED

| Area | UI | Backend integration | Overall |
| --- | --- | --- | --- |
| Accounts and sign-in | COMPLETED | COMPLETED | COMPLETED |
| Passenger rides | PARTIALLY COMPLETED | PARTIALLY COMPLETED | PARTIALLY COMPLETED: no review form, no route map |
| Taxi driver | COMPLETED | COMPLETED | PARTIALLY COMPLETED: two bugs (section 14) |
| Taxi admin | COMPLETED | COMPLETED | PARTIALLY COMPLETED: one bug (section 14) |
| Goods: driver registration | COMPLETED | COMPLETED | BLOCKED for real use: no admin screen can verify a goods driver |
| Goods: customer booking | NOT STARTED | NOT STARTED (API exists) | NOT STARTED |
| Goods: driver requests, quotes and jobs | NOT STARTED | NOT STARTED (API exists) | NOT STARTED |
| Goods: admin | NOT STARTED | NOT STARTED (API exists) | NOT STARTED |

There are 33 page components, and all of them are routed. The taxi product is close to complete. Goods
transport has 2 pages, both for driver registration.

No percentage is given: it would depend on how unbuilt goods screens are weighted.

## 2. Completed screens

"Integration" means that the page calls the real API.

| Screen | Route | UI | Integration |
| --- | --- | --- | --- |
| Home | `/` | COMPLETED | COMPLETED (nearby taxis; popular routes are static, see section 8) |
| Search results, sort and filters | `/rides` | COMPLETED | COMPLETED |
| Sign in | `/login` | COMPLETED | COMPLETED |
| Register | `/register` | COMPLETED | COMPLETED |
| My Rides | `/my-rides` | COMPLETED | COMPLETED |
| Become a driver | `/become-driver` | COMPLETED | COMPLETED |
| Explore | `/explore` | COMPLETED | None needed: static route data |
| Not found | any other | COMPLETED | None needed |
| Driver dashboard | `/driver` | COMPLETED | COMPLETED |
| Post a ride | `/driver/post` | COMPLETED | COMPLETED |
| Driver rides | `/driver/rides` | COMPLETED | COMPLETED |
| Manage ride, with GPS sharing | `/driver/rides/:id` | COMPLETED | COMPLETED |
| Edit ride | `/driver/rides/:id/edit` | COMPLETED | COMPLETED |
| Booking requests | `/driver/bookings` | COMPLETED | COMPLETED |
| Earnings | `/driver/earnings` | COMPLETED | COMPLETED (worked out from rides) |
| Taxi vehicle | `/driver/vehicles/new`, `/:id` | COMPLETED | COMPLETED |
| Admin overview | `/admin` | COMPLETED | COMPLETED |
| Admin drivers | `/admin/drivers` | COMPLETED | COMPLETED |
| Admin users and user | `/admin/users`, `/:id` | COMPLETED | COMPLETED |
| Admin rides and ride | `/admin/rides`, `/:id` | COMPLETED | COMPLETED |
| Admin bookings and booking | `/admin/bookings`, `/:id` | COMPLETED | COMPLETED |
| Admin activity | `/admin/activity` | COMPLETED | COMPLETED (taxi actions only) |
| Goods vehicle and its papers | `/driver/goods/vehicles/new`, `/:id` | COMPLETED | COMPLETED (Cloudinary simulated in tests) |

## 3. Partially completed screens

| Screen | What works | What is missing |
| --- | --- | --- |
| Booking `/bookings/:id` | Status, cancelling, live driver map | No way to review a completed ride. The API has `POST /bookings/:code/review`. |
| Ride details `/rides/:id` | Everything needed to request a seat | The route map is a fixed drawing (UI ONLY). Reviews of the driver are not shown, though the API has them. |
| Passenger profile `/profile` | Details, password, places, settings | Malayalam and Hindi can be chosen, but the app stays in English (UI ONLY). No profile photo for passengers. |
| Driver profile `/driver/profile` | Everything on it | Scrolls sideways on phones. "View document" leaves a blank tab. |
| Admin driver `/admin/drivers/:id` | Review of driver and documents | Same blank tab. Shows no goods papers or vehicles. |
| Notifications | List, unread count, mark as read, live updates | The goods notification links to `/goods/bookings/:code`, which has no page. |
| Goods transport `/driver/goods` | Registration, checklist, areas, licence, vehicles, availability | A driver cannot get verified without someone calling the admin API directly (BLOCKED). |

## 4. Screens not yet implemented

All are NOT STARTED. The goods APIs for them exist.

**Goods customer**
- Choosing between passenger rides and goods transport
- Booking form, price estimate and goods photos
- List of own bookings
- Booking details: status, delivery code, cancelling, confirming receipt
- Comparing and selecting quotes
- Complaints

**Goods driver**
- Requests: list, details, accept, decline
- Sending, changing and withdrawing a quote
- Jobs: list, details, status steps, delivery photos, delivery code, giving up a job

**Goods admin**
- Statistics and activity
- Provider verification and suspension, goods vehicles and papers
- Vehicle types and prices
- Bookings: cancelling, marking as delivered, completing
- Complaints

**Taxi and general**
- Review form for passengers (API exists)
- Payments and ride complaints (no API either)
- Password reset (no API either)

Goods live tracking has no backend yet.

## 5. Components

| Folder | Files | Contents |
| --- | --- | --- |
| `components/ui` | 18 | Button, Card, Sheet, ConfirmSheet, TextField, SelectField, Switch, Stepper, StateMessage, Skeleton, Toast and others |
| `components/driver` | 19 | Ride form, request card, licence, vehicles, verification, earnings chart, GPS sharing |
| `components/rides` | 10 | Ride card, timeline, fare, seats, route drawing |
| `components/goods` | 7 | Area picker, areas, availability, verification, vehicles, document row, status badge |
| `components/admin` | 5 | List, details, reason sheet, search, badges |
| `components/bookings` | 5 | Booking card, status, cancelling, live location |
| `components/profile` | 4 | Personal details, password, saved places, role links |
| `components/auth`, `search`, `brand` | 3, 3, 2 | Sign-in helpers, search form, place and date pickers, logo |

**Most reused** (number of files that import it): Button 47, PageHeader 30, Card 29, StateMessage 24,
Skeleton 24, FieldMessage 22, Badge 16, Sheet 13, TextField 13, DetailList 11.

**The goods screens reuse** `LicenceCard`, `VerificationBadge` and the `ui` components.

**Unused:** `components/ApiStatus.tsx` (with `useHealth` and `health.service.ts`),
`components/driver/PhotoButton.tsx`, and `arrivesAt` in `lib/driverRide.ts`.

## 6. Forms and validation

The API checks everything again. Most forms show its field errors next to the field.

| Form | Checks in the browser | Status |
| --- | --- | --- |
| Sign in | Indian mobile number, password required | COMPLETED |
| Register | Name of 2 to 80 characters, mobile number, optional email, password of 10 or more | COMPLETED |
| Admin PIN | 4 to 32 characters | COMPLETED |
| Personal details | As for registering; current password if the phone number changes | COMPLETED |
| Change password | Current password, new one of 10 or more | COMPLETED |
| Saved place | Label of up to 24 characters, at most 10 places | COMPLETED |
| Ride search | Both places required, different places, date within 30 days, passenger limit | COMPLETED |
| Seat request | Seats limited to those available, pickup and drop-off from a list | COMPLETED |
| Post or edit a ride | Route, minimum notice, approved vehicle, fare limits, seats; locked fields once booked | COMPLETED |
| Taxi vehicle | Registration format, model, colour, capacity by type, at most 3 photos | COMPLETED |
| Driving licence | Number format, date not in the past | COMPLETED |
| Experience | 0 to 70 years, at least one language | COMPLETED |
| Taxi documents | File type and size, vehicle required. Expiry is optional and past dates are only refused by the API. | COMPLETED |
| Admin reason | 3 to 300 characters | COMPLETED |
| Goods areas | At least one district or town | COMPLETED |
| Goods vehicle | Type, model, registration format, load limit of the type, at most 5 photos | COMPLETED |
| Goods documents | File type and size, expiry required for insurance, no past dates | COMPLETED |
| Goods booking, quote, delivery, complaint | None | NOT STARTED |
| Ride review | None | NOT STARTED |

## 7. API integration by module

| Module | Client file | UI | Integration | Not used by the client |
| --- | --- | --- | --- | --- |
| Sign-in and sessions | `auth.service.ts` | COMPLETED | COMPLETED | |
| Users and profile | `user.service.ts` | COMPLETED | COMPLETED | |
| Ride search | `rides.service.ts` | COMPLETED | PARTIALLY COMPLETED | `GET /drivers/:id/reviews` |
| Bookings | `bookings.service.ts` | PARTIALLY COMPLETED | PARTIALLY COMPLETED | `POST /bookings/:code/review` |
| Taxi driver | `driver.service.ts` | COMPLETED | COMPLETED | `GET /driver/rides/:id` (the page uses the list) |
| Notifications | `notifications.service.ts` | COMPLETED | COMPLETED | |
| Live updates and GPS | `live.service.ts` | COMPLETED | COMPLETED | |
| Uploads | `upload.service.ts` | COMPLETED | COMPLETED in code | Listing and deleting own files |
| Taxi admin | `admin.service.ts` | COMPLETED | COMPLETED | `POST /admin/documents/purge-expired` |
| Goods registration | `goods.service.ts` | COMPLETED | COMPLETED | |
| Goods customer | none | NOT STARTED | NOT STARTED | All except `GET /goods/categories` |
| Goods requests and jobs | none | NOT STARTED | NOT STARTED | All `/driver/goods/requests`, `/jobs`, `/files` |
| Goods admin | none | NOT STARTED | NOT STARTED | All `/admin/goods/*` |
| Health | `health.service.ts` | Not shown anywhere | Written but unused | |

## 8. Mock data

**None found in the app.** Sample API answers exist only in `src/test/`, which the build leaves out.

These are fixed in the client. They are reference data, not mock data:

- `data/places.ts`: six towns with stops and coordinates.
- `data/routes.ts`: distances, the **suggested fare** formula (₹20 plus ₹2.40 per km) and popular routes. Home and
  Explore show these as estimates. Drivers set the real fare. They must match the server by hand.
- `lib/goods.ts`: the 14 Kerala districts, matching `server/src/data/goods.ts`.
- `RouteMap.tsx`: a drawing labelled "Route sketch, not to scale".

## 9. Responsive design

**PARTIALLY COMPLETED.** Every page was measured in Chrome for sideways overflow. Pages with a list or details had
real records, with two exceptions: earnings had no completed rides, and goods vehicle details was checked in an
earlier run at 390 px only.

| Width | Result |
| --- | --- |
| Phone, 390 px | All pages fit except `/driver/profile`, which is 11 px too wide (41 px at 360 px) |
| Tablet, 768 px | All pages fit |
| Desktop, 1280 px | All pages fit |

Phones have a bottom navigation bar, and wider screens have one at the top. Lists and details use two or more
columns on wide screens. **Not tested:** real phones, Safari, Firefox and landscape.

## 10. Loading, error, empty and success states

| State | Status | How |
| --- | --- | --- |
| Loading | COMPLETED | Placeholders on every page that loads data, and busy buttons |
| Error | COMPLETED | Message with "Try again" on every page that loads data; form errors by field |
| Empty | COMPLETED | Every list has its own message, most with a next step |
| Success | COMPLETED | Short pop-up message or a move to the result |
| Signed out, wrong role | COMPLETED | `RequireRole` |
| App crash | NOT STARTED | No error page of our own if a page crashes; React Router shows its default |

## 11. Frontend tests

`npx vitest run`: **24 of 24 passed**, in 3 files.

| File | Tests |
| --- | --- |
| `lib/goods.test.ts` | 6 |
| `pages/driver/goods/GoodsDriverPage.test.tsx` | 9 |
| `pages/driver/goods/GoodsVehiclePage.test.tsx` | 9 |

They replace only the network. **They cover goods registration only. The sign-in, passenger, taxi driver and admin
screens have no automated frontend tests.**

Browser runs against the real API (temporary scripts, not in the repository):

| Check | Result |
| --- | --- |
| Every page at three widths | 36 of 37 passed. The failure is the driver profile. |
| Passenger requests a seat, driver accepts, passenger sees it without reloading | Passed |
| Goods registration, upload, refused paper, verification, availability, suspension | Passed. The admin steps were API calls. |
| JavaScript errors | None |

**Not tested in a browser:** real Cloudinary uploads, GPS sharing, starting and completing a ride, the admin
decision buttons, the admin PIN.

## 12. TypeScript, ESLint and build

| Check | Result |
| --- | --- |
| TypeScript (`tsc -b`) | Passed |
| ESLint | Passed, no warnings |
| Production build | Passed |

One build warning: the main file is 593 kB (185 kB compressed), over Vite's 500 kB guideline. Admin pages and
Socket.IO already load separately.

## 13. Files created and modified

Everything uncommitted belongs to goods transport.

**Client, created (19)**
- `components/goods/`: `AreaPicker`, `AreasCard`, `AvailabilityCard`, `DocumentRow`, `GoodsVehiclesCard`,
  `GoodsVerificationCard`, `VehicleStatusBadge`
- `pages/driver/goods/`: `GoodsDriverPage`, `GoodsVehiclePage`, and a test for each
- `hooks/useGoods.ts`, `lib/goods.ts`, `lib/goods.test.ts`, `services/goods.service.ts`, `types/goods.ts`
- `test/`: `goodsData.ts`, `render.tsx`, `setup.ts`

**Client, modified (9)**

| File | Change |
| --- | --- |
| `package.json`, `package-lock.json` | Test libraries (development only) and the `test` script |
| `vite.config.ts` | Test settings |
| `routes/router.tsx` | Three goods routes |
| `pages/driver/DriverProfilePage.tsx`, `components/profile/RoleSwitchLink.tsx` | Link to goods transport |
| `pages/NotificationsPage.tsx`, `types/notification.ts` | Goods notifications |
| `services/upload.service.ts` | Permit uploads |

**Server and root:** 14 server files and `README.md` modified, and the goods models, services, routes and tests
created. `git status` has the full list.

## 14. Known bugs and pending tasks

**Bugs**

| # | Problem | Where | Origin |
| --- | --- | --- | --- |
| 1 | The driver profile scrolls sideways on phones once a taxi vehicle is added: the vehicle row does not shrink | `components/driver/VehiclesCard.tsx` and the grid in `DriverProfilePage.tsx` | Before goods transport |
| 2 | "View document" opens a blank tab as well as the document. `window.open` with `noopener` returns nothing, so the first tab is never used. A strict pop-up blocker may also stop the second. | `VerificationCard.tsx`, `AdminDriverPage.tsx` | Before goods transport |
| 3 | The goods "driver cancelled" notification leads to "page not found" | `/goods/bookings/:code` | Goods, until Phase 3 |

`GoodsVehiclesCard.tsx` has the same layout as bug 1, so a long vehicle name could cause it there too. It did not in
testing.

**Pending**
- No goods driver can be verified from the app, so none can take jobs.
- Goods vehicle types have to be added (`npm run add-goods-categories`) and priced. Until then drivers see "Not open yet".
- Try one real Cloudinary upload.
- `docs/integration-map.md` is out of date. It says that the app has no file uploads and does not list goods transport.
- Remove the unused files in section 5.

## 15. Git

| | |
| --- | --- |
| Branch | `main`, level with `origin/main` at last fetch |
| Last commit | `72c4a4a` Fix live location QA issues and add Socket.IO tracking tests |
| Modified files | 24 |
| New files | See `git status`; includes this report |
| Other local branches | `DEPLOY`, `feature/client-auth`, `gpsadd`: all already in `main` |

**All goods transport work is uncommitted and exists only on this computer.** Render deploys automatically, so
pushing to its branch publishes the work.

`SEATGO_BACKEND_INTEGRATION_STATUS.md` appeared during this audit. It was written separately and left as it is.

## Phase summary

| Phase | Backend | Frontend UI | Integration | Overall |
| --- | --- | --- | --- | --- |
| Accounts and sign-in | COMPLETED | COMPLETED | COMPLETED | COMPLETED |
| Passenger rides | COMPLETED | PARTIALLY COMPLETED | PARTIALLY COMPLETED | PARTIALLY COMPLETED |
| Taxi driver | COMPLETED | PARTIALLY COMPLETED (bugs 1, 2) | COMPLETED | PARTIALLY COMPLETED |
| Taxi admin | COMPLETED | PARTIALLY COMPLETED (bug 2) | COMPLETED | PARTIALLY COMPLETED |
| Goods 1: models and APIs | COMPLETED | Not applicable | Not applicable | COMPLETED |
| Goods 2: driver and vehicle registration | COMPLETED | COMPLETED | COMPLETED | COMPLETED, but BLOCKED for real use until Phase 5 |
| Goods 3: customer booking | COMPLETED | NOT STARTED | NOT STARTED | NOT STARTED |
| Goods 4: driver requests and quotes | COMPLETED | NOT STARTED | NOT STARTED | NOT STARTED |
| Goods 5: admin | COMPLETED | NOT STARTED | NOT STARTED | NOT STARTED |
| Goods 6: tracking and notifications | One notification only | NOT STARTED | NOT STARTED | NOT STARTED |
| Goods 7: full regression testing | NOT STARTED | NOT STARTED | NOT STARTED | NOT STARTED |

## Recommended next tasks

1. **Review and commit the goods work to a separate branch**, so that it is backed up without being deployed.
2. **Fix bugs 1 and 2.** Both are small and affect current taxi users.
3. **Build the admin screens for goods verification and prices first**, ahead of the rest of Phase 5. Without them no
   goods driver can work and no fixed price exists.
4. **Phase 3**, customer booking. This also fixes bug 3.
5. **Phase 4**, driver requests, quotes and jobs. Goods transport then works from start to finish.
6. **The rest of Phase 5, then Phases 6 and 7.**
7. **Alongside:** the ride review form, tests for sign-in and seat booking, and one real Cloudinary upload.
