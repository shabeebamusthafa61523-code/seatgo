# SeatGo: API requirements for Vehicle Assistance and Vehicle Rental

For Antigravity. Written 30 December 2026 on branch `goods2`.

**None of the 158 endpoints below exist.** They are proposals from the frontend: 76 for Assistance and 82 for Rental. The screens are built against them, so a changed path or field also needs a change in `client/src/services/assistance.api.ts` or `rental.api.ts`. A frontend test checks that this document names every operation in those two files.

## 1. What exists and what does not

### Confirmed in the server code today

| Function | Where | Use for the new services |
|---|---|---|
| Sign-in, refresh, roles `passenger`, `driver`, `admin` | `routes/auth.routes.ts`, `middleware/auth.ts` | As it is |
| Errors as `{ message, errors: [{ path, message }] }` | `middleware/` error handler | Same shape. The forms show each error at the field named in `path` |
| Lists with `page` and `limit` (default 20, at most 100) | `validators/common.ts` | Same, answered as `{ items, total, page, limit }` |
| Signed private uploads to Cloudinary, photos 5 MB, documents 10 MB | `routes/upload.routes.ts`, `models/StoredFile.ts` | Needs new purposes (section 5) |
| Temporary links to private files, retention | `services/file.service.ts` | As it is. Purging expired documents is started by hand |
| In-app notifications, pushed to open pages through Socket.IO | `services/notification.service.ts`, `sockets/` | Needs the kinds `assistance` and `rental` |
| Complaints for rides and goods | `models/Complaint.ts` | Needs links to the new bookings |
| Audit log | `models/AuditLog.ts` | Needs the new targets |
| Live position of a ride | `sockets/` | Only for rides |

### Not there

- **No payments.** `models/Payment.ts` says "Schema only. Nothing creates or processes payments yet", and it is tied to ride bookings.
- **No background jobs.** No scheduler was found in the code or in `package.json`.
- **No Web Push, SMS or calls.** Notifications reach only people who have SeatGo open.
- No model, route or service for assistance or rental. Reviews are tied to rides.

### Backend prerequisites

| Prerequisite | Needed by | Why the service cannot open without it |
|---|---|---|
| Web Push and SMS | Assistance (blocking), Rental | An offer lasts under a minute. A provider with the phone in a pocket would never see it |
| Job scheduler that survives a restart | Both (blocking) | Ends offers, starts rounds, escalates, ends holds and unpaid bookings, marks late returns, checks expiring papers |
| Dispatch and escalation | Assistance (blocking) | Section 4.1 |
| Conflict-safe calendar | Rental (blocking) | Two customers must never get the same vehicle. The check in the browser is only a convenience |
| Payments, deposits, refunds | Rental (blocking), Assistance cancellation charges | Order, signed webhook, refund, deposit kept apart from the rent |
| Verification and documents | Both (blocking) | New upload purposes, requirement lists, decisions with reasons |
| Road distance and arrival time | Assistance | Without it, send `distanceKind: "straight_line"` and leave `etaAt` out |

### Decisions needed from SeatGo

1. **Who may be a provider or operator.** The app opens these pages to anyone with the `passenger` role, and the API decides by profile. A new role is not needed.
2. **Fuel delivery** and **self-drive** stay off until legally approved. The frontend hides both even if the API sends them. The API must refuse them too.
3. Which documents renters must send. The list comes from the settings, so nothing is fixed in the app.
4. Real prices, commission, cancellation charges and rental terms.
5. Which payment provider to use.

## 2. Vehicle Assistance

### Rules for every endpoint (Assistance and Rental)

- **Access.** A bearer token is required everywhere. Look every record up together with its owner. Answer **404**, not 403, for someone else’s record.
- **Validation.** Check everything again with Zod. Trim text and refuse unknown fields. A file ID must belong to the sender and have the right purpose.
- **Common errors.** 400 invalid input or not allowed by a business rule, with `errors` when a field is to blame, 401 not signed in, 403 wrong role or suspended, 404 not found, 409 the state has changed (the app reloads), 429 too many requests. The `message` is shown to the person as it is.
- **Units.** Money in whole rupees, times in epoch milliseconds, days as `YYYY-MM-DD` in Indian time.
- **Status changes** are conditional writes on the present status, and each adds an entry to `history`.
- **Codes** in addresses are readable: `SA…` and `SR…`.
- **A person’s whole record** is answered after each change, unless the table says otherwise.

### 2.1 Customer

Access: role `passenger`, own requests only.

| Method | Path | Purpose | Request | Response | Rules and status change | Errors besides the common ones | Notify |
|---|---|---|---|---|---|---|---|
| GET | `/assistance/services` | Active services, and whether help is available near a place | `{ lat?: number; lng?: number }` | `AssistanceService[]` | Active services only. Never `fuel_delivery` until approved. `availability` is `unknown` without a place. `lat` −90…90, `lng` −180…180 | – | – |
| GET | `/assistance/vehicles` | The customer’s saved vehicles | None | `CustomerVehicle[]` | – | – | – |
| POST | `/assistance/vehicles` | Save a vehicle | `CustomerVehicleInput` | `CustomerVehicle` | `model` 2–60, Indian number plate, `colour` ≤ 30 | 409 same plate saved twice | – |
| DELETE | `/assistance/vehicles/:id` | Remove a saved vehicle | None | Nothing (204) | Kept inside old requests as a copy | 409 used by an open request | – |
| POST | `/assistance/estimate` | Price before asking for help. Leaves the price out when none is set | `AssistanceEstimateInput` | `AssistanceEstimate` | Service active and suited to the vehicle. Destination needed when `needsDestination`. Leave `price` out when none is set, never guess one | 400 outside the open areas | – |
| GET | `/assistance/requests` | Own requests, newest first | `PageRequest` | `Page<AssistanceRequest>` | – | – | – |
| POST | `/assistance/requests` | Ask for help. One open request per customer | `AssistanceInput` | `AssistanceRequest` | One open request per customer. Words ≥ 3 characters with a pin, ≥ 8 without. `description` 5–500. ≤ 4 photos owned by the customer. Creates `searching` | 409 already has an open request, 400 outside the open areas | Offers to providers of the first round |
| GET | `/assistance/requests/:code` | One own request with its live state | None | `AssistanceRequest` | `startCode` only while `arrived`. `helper.phone` and `position` only from `assigned` until the job ends. `cancellation` is worked out now | – | – |
| POST | `/assistance/requests/:code/cancel` | Cancel. Always free for an emergency | `CancelAssistanceInput` | `AssistanceRequest` | Before `in_progress`. `isEmergency` is always free. Otherwise the charge shown in `cancellation`. → `cancelled` | 409 too late | Provider |
| POST | `/assistance/requests/:code/escalate` | Ask SeatGo staff to step in | None | `AssistanceRequest` | `searching` → `needs_operator`. The search goes on | 409 other status | Admins |
| POST | `/assistance/requests/:code/quotes/:id/answer` | Accept or decline a quote | `{ isAccepted: boolean }` | `AssistanceRequest` | Before `expiresAt`. Accepting makes the price `agreed`. Declining returns to `searching` | 409 answered or expired | Provider |
| POST | `/assistance/requests/:code/extras/:id/answer` | Approve or decline an extra charge | `{ isApproved: boolean }` | `AssistanceRequest` | Only `waiting`. Approving adds it to the price in the same write. Nothing counts without approval | 409 already answered | Provider |
| POST | `/assistance/requests/:code/confirm` | Confirm that the work is done | None | `AssistanceRequest` | `completed` → `closed`. The price becomes `final` | 409 other status | Provider |
| POST | `/assistance/requests/:code/review` | Rate the provider, once | `ReviewInput` | `AssistanceRequest` | Only `closed`, once. `rating` 1–5, `comment` ≤ 1000 | 409 already rated | Provider |
| POST | `/assistance/requests/:code/complaints` | Send a complaint. One open at a time | `ComplaintInput` | `ServiceComplaint` | `description` 10–2000. One open complaint per request and person | 409 one is open | Admins |
| GET | `/assistance/requests/:code/files/:id` | Temporary link to a private photo of the request | None | `{ url: string }` | Only photos of this request | – | – |

### 2.2 Provider

Access: signed in with an assistance profile, own data only.

| Method | Path | Purpose | Request | Response | Rules and status change | Errors besides the common ones | Notify |
|---|---|---|---|---|---|---|---|
| GET | `/provider/assistance/profile` | Own profile. 404 before registration | None | `AssistanceProvider` | – | 404 not registered (the app then shows registration) | – |
| POST | `/provider/assistance/profile` | Register as a provider | `AssistanceProviderInput` | `AssistanceProvider` | `contactName` 2–80, Indian mobile number, `address` 5–300, `radiusKm` 1–200, hours needed unless always open, `base.pin` required. Starts `unverified` | 409 already registered | – |
| PUT | `/provider/assistance/profile` | Change the profile | `AssistanceProviderInput` | `AssistanceProvider` | `contactName` 2–80, Indian mobile number, `address` 5–300, `radiusKm` 1–200, hours needed unless always open, `base.pin` required. Changing the name or address of a verified provider may need a new check | – | – |
| GET | `/provider/assistance/skills` | Skills a provider can ask approval for | None | `{ key: string; name: string }[]` | – | – | – |
| PUT | `/provider/assistance/skills` | Choose skills. New ones start unverified, kept ones stay as they are | `{ skills: string[] }` | `AssistanceProvider` | At least one key from the list. Kept skills keep their status, new ones are `unverified` | 409 removing a skill used by an active job | – |
| POST | `/provider/assistance/verification` | Send profile, skills and papers for checking | None | `AssistanceProvider` | Every required paper is present and at least one skill is chosen. `unverified`/`rejected` → `pending`, for the profile and its unverified skills | 400 something is missing | Admins |
| POST | `/provider/assistance/documents` | Send a paper of the provider | `DocumentInput` | `ServiceDocument` | `kind` from `requiredDocuments`. `expiresOn` when needed, not in the past. Replaces the earlier one → `pending` | 400 expired | – |
| GET | `/provider/assistance/documents/:id/download` | Temporary link to an own paper | None | `{ url: string }` | – | – | – |
| PUT | `/provider/assistance/online` | Go online or offline. Only verified providers can go online | `{ isOnline: boolean }` | `AssistanceProvider` | Verified, not suspended, at least one verified skill. Offline withdraws open offers | 403 not verified or suspended | – |
| PUT | `/provider/assistance/location` | Send the current position while online | `{ lat: number; lng: number; accuracyM: number }` | Nothing (204) | Only while online or on a job. Every 20 s at most. Keep the latest, delete it when offline | 409 offline | Customer of the active job (live event) |
| GET | `/provider/assistance/dashboard` | Counts for the first screen | None | `ProviderDashboard` | – | – | – |
| GET | `/provider/assistance/vehicles` | Own service vehicles | None | `AssistanceVehicle[]` | – | – | – |
| POST | `/provider/assistance/vehicles` | Add a service vehicle | `AssistanceVehicleInput` | `AssistanceVehicle` | `towCapacityKg` when `canTow`. → `pending` | 409 plate in use | Admins |
| PUT | `/provider/assistance/vehicles/:id` | Change a vehicle. It has to be approved again | `AssistanceVehicleInput` | `AssistanceVehicle` | Raises `revision`. → `pending` | 409 used by an active job | Admins |
| DELETE | `/provider/assistance/vehicles/:id` | Remove a vehicle | None | Nothing (204) | – | 409 used by an active job | – |
| POST | `/provider/assistance/vehicles/:id/documents` | Send a paper of a vehicle | `DocumentInput` | `ServiceDocument` | As for provider papers | – | – |
| GET | `/provider/assistance/offers` | Open offers, without the customer’s name, number or exact place | None | `DispatchOffer[]` | **Never** the name, number, exact place, pin or plate. `distanceKm` rounded | – | – |
| POST | `/provider/assistance/offers/:id/accept` | Take an offer. Sends a quote when no price is set | `{ quote?: { lines: PriceLine[]; note?: string } }` | `AssistanceJob` | One atomic write: the first provider wins, others’ offers become `withdrawn`. No other active job. `quote` needed when there is no price, then `isQuotePending`. → `assigned` | 409 taken or expired | Customer, and the other providers |
| POST | `/provider/assistance/offers/:id/decline` | Leave an offer to others | None | Nothing (204) | Offer → `declined`. Next round starts early when all have answered | 409 expired | – |
| GET | `/provider/assistance/jobs` | Own jobs, newest first | `PageRequest` | `Page<AssistanceJob>` | – | – | – |
| GET | `/provider/assistance/jobs/:code` | One own job | None | `AssistanceJob` | Exact place and number only while the job is active | – | – |
| POST | `/provider/assistance/jobs/:code/status` | Move the job on | `{ status: 'en_route' \| 'arrived' \| 'loaded' \| 'delivered' \| 'completed' }` | `AssistanceJob` | `assigned`→`en_route`→`arrived`; `in_progress`→`completed`; towing `in_progress`→`loaded`→`delivered`→`completed`. Not while a quote is pending. Not `completed` while an extra charge waits | 409 wrong order | Customer |
| POST | `/provider/assistance/jobs/:code/start` | Start the work with the customer’s code | `{ startCode: string }` | `AssistanceJob` | `arrived` → `in_progress`. Limit wrong attempts | 400 wrong code, 429 too many attempts | Customer |
| POST | `/provider/assistance/jobs/:code/extras` | Ask the customer to approve an extra charge | `{ reason: string; lines: PriceLine[] }` | `AssistanceJob` | Between `arrived` and `completed`. One waiting at a time. Amounts > 0, `reason` 5–300 | 409 one is waiting | Customer (urgent) |
| POST | `/provider/assistance/jobs/:code/photos` | Add photos from before or after the work | `{ stage: 'before' \| 'after'; photoIds: string[] }` | `AssistanceJob` | `before` from `arrived`, `after` from `in_progress`. ≤ 6 at a time | – | – |
| POST | `/provider/assistance/jobs/:code/cancel` | Give up a job. The search starts again | `{ reason: string }` | Nothing (204) | Before `in_progress`. → `searching`, never offered to the same provider again. Counts in performance | 409 too late | Customer, admins |
| GET | `/provider/assistance/jobs/:code/files/:id` | Temporary link to a photo of the job | None | `{ url: string }` | – | – | – |
| GET | `/provider/assistance/earnings` | Totals and the latest finished jobs | None | `AssistanceEarnings` | – | – | – |
| GET | `/provider/assistance/reviews` | Ratings from customers | `PageRequest` | `Page<PublicReview>` | – | – | – |
| POST | `/provider/assistance/jobs/:code/complaints` | Complain about a customer or a job | `ComplaintInput` | `ServiceComplaint` | As for customers | 409 one is open | Admins |

### 2.3 Admin

Access: role `admin`; every change and every opened file goes to the audit log.

| Method | Path | Purpose | Request | Response | Rules and status change | Errors besides the common ones | Notify |
|---|---|---|---|---|---|---|---|
| GET | `/admin/assistance/stats` | Numbers for the overview | None | `AssistanceStats` | – | – | – |
| GET | `/admin/assistance/board` | Every unfinished request and online provider | None | `DispatchBoard` | – | – | – |
| GET | `/admin/assistance/requests` | All requests. Search by code or customer | `PageRequest` | `Page<AssistanceRow>` | – | – | – |
| GET | `/admin/assistance/requests/:code` | One request with offers and contact details | None | `AdminAssistanceRequest` | – | – | – |
| POST | `/admin/assistance/requests/:code/assign` | Assign a provider by hand | `{ providerId: string; reason: string }` | `AdminAssistanceRequest` | Verified for this skill, online, free. From `searching`, `needs_operator` or `no_provider` → `assigned` | 409 provider busy or request taken | Customer, provider |
| POST | `/admin/assistance/requests/:code/dispatch` | Start the search again | `{ reason: string }` | `AdminAssistanceRequest` | `needs_operator`/`no_provider` → `searching`, round 1 | 409 has a provider | Providers |
| POST | `/admin/assistance/requests/:code/cancel` | Cancel for the customer, without a charge | `{ reason: string }` | `AdminAssistanceRequest` | Any open status → `cancelled`, no charge | 409 finished | Customer, provider |
| POST | `/admin/assistance/requests/:code/adjust` | Correct the price | `{ lines: PriceLine[]; reason: string }` | `AdminAssistanceRequest` | Replaces the lines. Keeps the old price in the history | 409 cancelled | Customer, provider |
| GET | `/admin/assistance/requests/:code/files/:id` | Temporary link to evidence. Each look is recorded | None | `{ url: string }` | – | – | – |
| GET | `/admin/assistance/providers` | Providers, longest wait first | `PageRequest` | `Page<AssistanceProviderRow>` | – | – | – |
| GET | `/admin/assistance/providers/:id` | One provider with vehicles, papers and performance | None | `AdminAssistanceProvider` | – | – | – |
| PATCH | `/admin/assistance/providers/:id/verification` | Verify or reject the provider | `SkillDecision` | `AdminAssistanceProvider` | Rejecting needs a reason | 409 papers still pending or rejected | Provider |
| PATCH | `/admin/assistance/providers/:id/skills/:skill` | Verify or reject one skill | `SkillDecision` | `AdminAssistanceProvider` | Each skill by itself. Towing needs an approved vehicle that can tow | 409 requirement not met | Provider |
| PATCH | `/admin/assistance/providers/:id/suspension` | Suspend from assistance, or lift it | `SuspensionInput` | `AdminAssistanceProvider` | Assistance only. Goes offline. Active job stays with an alert for admins | – | Provider |
| PATCH | `/admin/assistance/vehicles/:id` | Approve or reject a vehicle and its equipment | `VehicleDecision` | `AssistanceVehicle` | `revision` must be the current one | 409 changed since it was opened | Provider |
| PATCH | `/admin/assistance/documents/:id` | Approve or reject a paper | `{ status: 'approved' } \| { status: 'rejected'; reason: string }` | `ServiceDocument` | Only `pending`. Rejecting needs a reason | 409 already decided | Provider |
| GET | `/admin/assistance/documents/:id/download` | Temporary link to a paper. Each look is recorded | None | `{ url: string }` | – | – | – |
| GET | `/admin/assistance/services` | Every service, also the hidden ones | None | `AdminAssistanceService[]` | – | – | – |
| POST | `/admin/assistance/services` | Add a service | `AdminAssistanceServiceInput & { key: string }` | `AdminAssistanceService` | `key` small letters and `_`, not a held-back service. No price means quotes | 409 key in use, 400 held back | – |
| PUT | `/admin/assistance/services/:key` | Change a service and its price | `AdminAssistanceServiceInput` | `AdminAssistanceService` | New prices never change agreed ones | 400 held back | – |
| GET | `/admin/assistance/areas` | Where the service is offered | None | `CoverageArea[]` | – | – | – |
| POST | `/admin/assistance/areas` | Add an area | `{ name: string }` | `CoverageArea` | – | 409 name in use | – |
| PATCH | `/admin/assistance/areas/:id` | Open or close an area | `{ isActive: boolean }` | `CoverageArea` | Closing stops new requests only | – | – |
| GET | `/admin/assistance/settings` | Dispatch and cancellation rules | None | `AssistanceSettings` | – | – | – |
| PUT | `/admin/assistance/settings` | Change the rules | `AssistanceSettings` | `AssistanceSettings` | `maxRadiusKm` ≥ `startRadiusKm`. Applies to new searches | – | – |
| GET | `/admin/assistance/complaints` | Complaints, oldest first | `PageRequest` | `Page<AdminComplaint>` | – | – | – |
| PATCH | `/admin/assistance/complaints/:id` | Take on, resolve or dismiss | `ComplaintDecision` | `AdminComplaint` | `open`→`in_review`→`resolved`/`dismissed`. Closing needs an answer (3–2000) | 409 already closed | Reporter |
| GET | `/admin/assistance/refunds` | Refund records. Paying them back is not part of this screen | `PageRequest` | `Page<RefundRecord>` | – | – | – |
| GET | `/admin/assistance/audit` | What admins did | `PageRequest` | `Page<AuditRecord>` | – | – | – |
| GET | `/admin/assistance/reports/summary` | Totals for a period | `{ from: string; to: string }` | `ReportRow[]` | – | – | – |

### Assistance status changes

```
searching ──► assigned ──► en_route ──► arrived ──► in_progress ──► completed ──► closed
   │  ▲            │ provider gives up       (towing: in_progress ► loaded ► delivered ► completed)
   │  └────────────┘
   ├──► needs_operator ──► assigned | no_provider
   └──► cancelled   (customer: before in_progress; admin: any open status)
```

`status=active` and `status=finished` in the provider’s job list are groups. `status=suspended` in the admin’s provider list is not a verification status.

## 3. Vehicle Rental

The rules at the start of section 2 apply.

### 3.1 Customer

Access: role `passenger`, own bookings only.

| Method | Path | Purpose | Request | Response | Rules and status change | Errors besides the common ones | Notify |
|---|---|---|---|---|---|---|---|
| GET | `/rentals/categories` | Active categories | None | `RentalCategory[]` | – | – | – |
| GET | `/rentals/search` | Approved vehicles for a place and time, with a price | `RentalSearch` | `Page<RentalListing>` | `startsAt` in the future, `endsAt` later, notice and length within the settings. Approved, unpaused vehicles with valid papers of verified operators. Only with a chauffeur | – | – |
| GET | `/rentals/vehicles/:id` | One vehicle, priced when dates are given | `{ startsAt?: number; endsAt?: number }` | `RentalVehicleDetails` | Same visibility as search. `price` only with dates. The number plate stays hidden | – | – |
| POST | `/rentals/quote` | Exact price and availability | `RentalQuoteInput` | `RentalQuote` | `startsAt` in the future, `endsAt` later, notice and length within the settings. All prices come from the operator’s rates. Valid until `expiresAt` | – | – |
| POST | `/rentals/bookings` | Book. The same requestId never books twice | `RentalBookingInput` | `RentalBooking` | `startsAt` in the future, `endsAt` later, notice and length within the settings. Same `requestId` returns the first booking. Quote valid, `termsVersion` current, `passengers` ≤ seats, renter papers sent. Creates a hold in the same transaction. → `pending_payment`, or `pending_approval` when nothing is due now | 409 just taken, 409 quote expired or terms changed, 403 verification missing, 400 self-drive | Operator once paid |
| GET | `/rentals/bookings` | Own bookings. status is upcoming, active or past | `PageRequest` | `Page<RentalBooking>` | – | – | – |
| GET | `/rentals/bookings/:code` | One own booking | None | `RentalBooking` | `due` when something is to be paid. Phone numbers only from `confirmed`. `cancellation` worked out now | – | – |
| POST | `/rentals/bookings/:code/payments` | Start a payment at the payment provider. SeatGo never sees card details | `{ paymentId: string }` | `{ checkoutUrl: string }` | `paymentId` is the current `due.id`. Creates an order at the payment provider. `checkoutUrl` must be https. **Only the provider’s signed webhook marks it paid** | 409 expired or paid, 502 provider unavailable | – |
| POST | `/rentals/bookings/:code/cancel` | Cancel by the rules that were agreed | `{ reason?: string }` | `RentalBooking` | Before `handed_over`. Charge by the rules agreed at booking. Frees the calendar, starts the refund. → `cancelled` | 409 too late | Operator |
| POST | `/rentals/bookings/:code/extensions/check` | Whether a later return is possible, and its price | `{ endsAt: number }` | `ExtensionCheck` | `confirmed`, `handed_over` or `overdue`. Later than the present end. Changes nothing | 400 not later | – |
| POST | `/rentals/bookings/:code/extensions` | Ask for a later return | `{ endsAt: number }` | `RentalBooking` | As the check. One open extension. → extension `requested`, holds the time | 409 taken or one is open | Operator |
| POST | `/rentals/bookings/:code/condition/:stage/answer` | Agree with a condition report, or object | `{ isAgreed: boolean; comment?: string }` | `RentalBooking` | Once per stage. `comment` when not agreed | 409 answered | Operator |
| POST | `/rentals/bookings/:code/claims/:id/answer` | Accept or contest a damage claim | `{ isAccepted: boolean; response?: string }` | `RentalBooking` | Only `submitted`. `response` when contested. → `accepted` or `contested` | 409 answered | Operator; admins when contested |
| POST | `/rentals/bookings/:code/review/operator` | Rate the operator, once | `ReviewInput` | `RentalBooking` | Only `closed`, once | 409 already rated | Operator |
| POST | `/rentals/bookings/:code/review/vehicle` | Rate the vehicle, once | `ReviewInput` | `RentalBooking` | Only `closed`, once | 409 already rated | – |
| POST | `/rentals/bookings/:code/complaints` | Send a complaint. One open at a time | `ComplaintInput` | `ServiceComplaint` | `description` 10–2000. One open at a time | 409 one is open | Admins |
| GET | `/rentals/bookings/:code/files/:id` | Temporary link to a condition or claim photo | None | `{ url: string }` | – | – | – |
| GET | `/rentals/verification` | What is needed from this customer, and what was decided | None | `RenterVerification` | Lists only what is legally needed. Empty lists are allowed | – | – |
| PUT | `/rentals/verification/identity` | Save the identity details that are asked for | `RenterIdentity` | `RenterVerification` | Only fields in `identityFields`. Refuse others | 409 already verified | – |
| POST | `/rentals/verification/documents` | Send a paper | `DocumentInput` | `ServiceDocument` | `kind` from `requirements` | 400 expired | – |
| POST | `/rentals/verification/submit` | Ask for checking | None | `RenterVerification` | Everything required is there. → `pending` | 400 something is missing | Admins |
| GET | `/rentals/verification/documents/:id/download` | Temporary link to an own paper | None | `{ url: string }` | – | – | – |

### 3.2 Operator

Access: signed in with an operator profile, own fleet and bookings only.

| Method | Path | Purpose | Request | Response | Rules and status change | Errors besides the common ones | Notify |
|---|---|---|---|---|---|---|---|
| GET | `/provider/rentals/profile` | Own profile. 404 before registration | None | `RentalOperator` | – | 404 not registered | – |
| POST | `/provider/rentals/profile` | Register as an operator | `OperatorInput` | `RentalOperator` | `businessName` for a business. 1–20 areas. → `unverified` | 409 already registered | – |
| PUT | `/provider/rentals/profile` | Change the profile | `OperatorInput` | `RentalOperator` | As for registration | – | – |
| POST | `/provider/rentals/documents` | Send a licence or business paper | `DocumentInput` | `ServiceDocument` | `kind` from `requiredDocuments`. → `pending` | 400 expired | – |
| GET | `/provider/rentals/documents/:id/download` | Temporary link to an own paper | None | `{ url: string }` | – | – | – |
| POST | `/provider/rentals/verification` | Ask for checking | None | `RentalOperator` | All required papers. → `pending` | 400 something is missing | Admins |
| GET | `/provider/rentals/vehicles` | Own fleet | None | `RentalVehicle[]` | – | – | – |
| POST | `/provider/rentals/vehicles` | Add a vehicle as a draft | `RentalVehicleInput` | `RentalVehicle` | Active category. **Commercial registration only.** → `draft` | 409 plate in use, 400 private registration | – |
| PUT | `/provider/rentals/vehicles/:id` | Change a vehicle. It has to be approved again | `RentalVehicleInput` | `RentalVehicle` | Raises `revision`. An approved one → `pending`. Bookings stay | 409 on a trip | Admins |
| POST | `/provider/rentals/vehicles/:id/submit` | Send a vehicle for approval | None | `RentalVehicle` | Photos, rates and required papers exist. `draft`/`rejected` → `pending` | 400 something is missing | Admins |
| PUT | `/provider/rentals/vehicles/:id/pause` | Hide a vehicle from customers, or show it again | `{ isPaused: boolean }` | `RentalVehicle` | `approved` ↔ `paused`. Bookings stay | 409 other status | – |
| POST | `/provider/rentals/vehicles/:id/documents` | Send registration, insurance or permit | `DocumentInput` | `ServiceDocument` | As for operator papers | – | – |
| GET | `/provider/rentals/vehicles/:id/rates` | Prices of a vehicle, or null | None | `RentalRates \| null` | – | – | – |
| PUT | `/provider/rentals/vehicles/:id/rates` | Set the prices. Agreed bookings keep theirs | `RentalRates` | `RentalRates` | At least one of hourly, daily, weekly. Amounts ≥ 0. Agreed bookings keep theirs | – | – |
| GET | `/provider/rentals/vehicles/:id/blocks` | Bookings, holds and blocked times | `{ from: number; to: number }` | `CalendarBlock[]` | Everything that touches `from`–`to`, including the gap between rentals | – | – |
| POST | `/provider/rentals/vehicles/:id/blocks` | Block a time. 409 when it overlaps | `CalendarBlockInput` | `CalendarBlock` | Checked in the same transaction as bookings | 409 overlaps (name the conflict in `message`) | – |
| DELETE | `/provider/rentals/vehicles/:id/blocks/:blockId` | Remove an own block | None | Nothing (204) | Only `maintenance` and `manual` | 409 booking or hold | – |
| GET | `/provider/rentals/bookings` | Bookings. status is requests, upcoming, active or past | `PageRequest` | `Page<OperatorBooking>` | – | – | – |
| GET | `/provider/rentals/bookings/:code` | One booking | None | `OperatorBooking` | `customer.phone` only from `confirmed` | – | – |
| POST | `/provider/rentals/bookings/:code/approve` | Accept a request and name the chauffeur | `{ chauffeurName: string; chauffeurPhone: string }` | `OperatorBooking` | `pending_approval` → `confirmed`. Hold becomes a booking | 409 other status or papers expired | Customer |
| POST | `/provider/rentals/bookings/:code/decline` | Decline. The customer gets everything back | `{ reason: string }` | `OperatorBooking` | `pending_approval` → `declined`. Full refund | 409 other status | Customer |
| POST | `/provider/rentals/bookings/:code/cancel` | Cancel a confirmed booking | `{ reason: string }` | `OperatorBooking` | `confirmed` → `cancelled`. Full refund. Counts against the operator | 409 other status | Customer, admins |
| POST | `/provider/rentals/bookings/:code/condition/:stage` | Record the condition at pickup or return | `ConditionInput` | `OperatorBooking` | `pickup` while `confirmed`, `return` while `handed_over`/`overdue`. ≥ 1 photo, fuel 0–100, return odometer ≥ pickup. Cannot be changed after the customer’s answer | 409 already answered | Customer (asks for an answer) |
| POST | `/provider/rentals/bookings/:code/status` | Move the booking on | `{ status: 'handed_over' \| 'returned' \| 'inspected' \| 'no_show' }` | `OperatorBooking` | `confirmed`→`handed_over` needs an answered pickup report. `handed_over`/`overdue`→`returned` needs a return report. `returned`→`inspected` releases the deposit. `confirmed`→`no_show` only after the pickup time | 409 condition not met | Customer |
| POST | `/provider/rentals/bookings/:code/claims` | Report damage after the return | `DamageClaimInput` | `OperatorBooking` | `returned`, within a set time. ≥ 1 photo, amount > 0. → `disputed`, deposit stays held | 409 other status or too late | Customer, admins |
| POST | `/provider/rentals/bookings/:code/extensions/:id/answer` | Approve or decline a later return | `{ isApproved: boolean }` | `OperatorBooking` | Only `requested`. Checks the calendar again. → `approved` with `due`, or `declined` | 409 taken meanwhile | Customer |
| GET | `/provider/rentals/bookings/:code/files/:id` | Temporary link to a photo of the booking | None | `{ url: string }` | – | – | – |
| GET | `/provider/rentals/finance` | Earnings, settlements and transactions | None | `OperatorFinance` | – | – | – |

### 3.3 Admin

Access: role `admin`; every change and every opened file goes to the audit log.

| Method | Path | Purpose | Request | Response | Rules and status change | Errors besides the common ones | Notify |
|---|---|---|---|---|---|---|---|
| GET | `/admin/rentals/stats` | Numbers for the overview | None | `RentalStats` | – | – | – |
| GET | `/admin/rentals/operators` | Operators, longest wait first | `PageRequest` | `Page<OperatorRow>` | – | – | – |
| GET | `/admin/rentals/operators/:id` | One operator with papers and fleet | None | `AdminRentalOperator` | – | – | – |
| PATCH | `/admin/rentals/operators/:id/verification` | Verify or reject | `{ status: 'verified' } \| { status: 'rejected'; reason: string }` | `AdminRentalOperator` | Rejecting needs a reason | 409 papers not approved | Operator |
| PATCH | `/admin/rentals/operators/:id/suspension` | Suspend from rentals, or lift it | `{ isSuspended: true; reason: string } \| { isSuspended: false }` | `AdminRentalOperator` | Rentals only. Hides the fleet. Say what happens to confirmed bookings | – | Operator, affected customers |
| GET | `/admin/rentals/vehicles` | Vehicles. status can also be expiring | `PageRequest` | `Page<RentalVehicleRow>` | – | – | – |
| GET | `/admin/rentals/vehicles/:id` | One vehicle with papers and prices | None | `AdminRentalVehicle` | – | – | – |
| PATCH | `/admin/rentals/vehicles/:id` | Approve or reject | `{ status: 'approved'; revision: number } \| { status: 'rejected'; revision: number; reason: string }` | `AdminRentalVehicle` | Current `revision`. Papers approved and valid | 409 changed since it was opened | Operator |
| PATCH | `/admin/rentals/vehicles/:id/suspension` | Take a vehicle out, or put it back | `{ isSuspended: true; reason: string } \| { isSuspended: false }` | `AdminRentalVehicle` | → `suspended`, or back to `approved` | – | Operator |
| PATCH | `/admin/rentals/documents/:id` | Approve or reject a paper | `{ status: 'approved' } \| { status: 'rejected'; reason: string }` | `ServiceDocument` | Only `pending` | 409 already decided | Owner |
| GET | `/admin/rentals/documents/:id/download` | Temporary link to a paper. Each look is recorded | None | `{ url: string }` | – | – | – |
| GET | `/admin/rentals/renters` | Customers who sent papers | `PageRequest` | `Page<RenterRow>` | – | – | – |
| GET | `/admin/rentals/renters/:id` | One customer’s verification | None | `AdminRenter` | – | – | – |
| PATCH | `/admin/rentals/renters/:id` | Verify or reject a customer | `{ status: 'verified' } \| { status: 'rejected'; reason: string }` | `AdminRenter` | Rejecting needs a reason | 409 papers not decided | Customer |
| GET | `/admin/rentals/bookings` | All bookings. Search by code, customer or operator | `PageRequest` | `Page<RentalBookingRow>` | – | – | – |
| GET | `/admin/rentals/bookings/:code` | One booking with everything about it | None | `OperatorBooking` | – | – | – |
| POST | `/admin/rentals/bookings/:code/cancel` | Cancel with a full refund | `{ reason: string }` | `OperatorBooking` | Before `handed_over`. Full refund | 409 too late | Customer, operator |
| GET | `/admin/rentals/bookings/:code/files/:id` | Temporary link to evidence. Each look is recorded | None | `{ url: string }` | – | – | – |
| GET | `/admin/rentals/claims` | Damage claims, oldest first | `PageRequest` | `Page<ClaimRow>` | – | – | – |
| PATCH | `/admin/rentals/claims/:id` | Decide how much of the deposit is kept | `{ amount: number; reason: string }` | `OperatorBooking` | `submitted` or `contested` → `decided`. 0 ≤ amount ≤ claim and deposit. Rest of the deposit goes back. Booking → `closed` | 409 already decided | Customer, operator |
| GET | `/admin/rentals/payments` | Payments and deposits | `PageRequest` | `Page<AdminPayment>` | – | – | – |
| GET | `/admin/rentals/refunds` | Refund requests and their state | `PageRequest` | `Page<RentalRefund>` | – | – | – |
| PATCH | `/admin/rentals/refunds/:id` | Approve or reject a refund | `{ status: 'approved' } \| { status: 'rejected'; reason: string }` | `RentalRefund` | Only `requested`. Approving starts it at the payment provider. `paid` only by webhook | 409 already decided | Customer |
| GET | `/admin/rentals/complaints` | Complaints, oldest first | `PageRequest` | `Page<AdminComplaint>` | – | – | – |
| PATCH | `/admin/rentals/complaints/:id` | Take on, resolve or dismiss | `ComplaintDecision` | `AdminComplaint` | As for assistance | 409 already closed | Reporter |
| GET | `/admin/rentals/categories` | Every category, also the hidden ones | None | `AdminRentalCategory[]` | – | – | – |
| POST | `/admin/rentals/categories` | Add a category | `AdminRentalCategory` | `AdminRentalCategory` | – | 409 key in use | – |
| PUT | `/admin/rentals/categories/:key` | Change a category | `Omit<AdminRentalCategory, 'key'>` | `AdminRentalCategory` | Hiding keeps bookings | – | – |
| GET | `/admin/rentals/settings` | Terms, cancellation, commission and booking rules | None | `RentalSettings` | – | – | – |
| PUT | `/admin/rentals/settings` | Change the rules. Agreed bookings keep theirs | `RentalSettings` | `RentalSettings` | Percentages 0–100. New `terms` get a new version. Agreed bookings keep the old rules | – | – |
| GET | `/admin/rentals/audit` | What admins did | `PageRequest` | `Page<AuditRecord>` | – | – | – |
| GET | `/admin/rentals/reports/summary` | Totals for a period | `{ from: string; to: string }` | `ReportRow[]` | – | – | – |

### Rental status changes

```
pending_payment ──► pending_approval ──► confirmed ──► handed_over ──► returned ──► inspected ──► closed
      │                    │                │              │  ▲           │                         ▲
   expired              declined     cancelled | no_show   overdue     disputed ── claim settled ───┘
```

- `cancelled` is possible until `handed_over`.
- Groups in lists: customers use `upcoming`, `active`, `past`; operators also `requests`. In the admin’s vehicle list, `expiring` means papers that end within 30 days.

## 4. Background work

### 4.1 Assistance dispatch

1. On creation, find providers who are online, free, verified for the skill, not suspended, within reach, and with a fresh position. Emergencies also go to those with `takesEmergencies` outside their hours.
2. Send `providersPerWave` offers. Each lasts `offerSeconds`.
3. When all are declined or expired, widen the distance and start the next round.
4. After `maxWaves` or `maxRadiusKm`, change to `needs_operator` and alert the admins.
5. An admin assigns someone, starts again, or ends it as `no_provider`.
6. Restarting the server must not lose a search.

### 4.2 Rental jobs

- End `pending_payment` after `paymentMinutes`, free the hold → `expired`.
- End extensions that are not answered or paid in time.
- `handed_over` past the end → `overdue`, and tell both sides.
- Remind before pickup and return.
- Settle deposits after `inspected`, then `closed`.
- Hide vehicles whose papers have expired. Warn operators 30 and 7 days before.

### 4.3 Conflict-safe booking

- Bookings, holds, maintenance and manual blocks go in one collection per vehicle.
- Two periods clash when `a.startsAt < b.endsAt && b.startsAt < a.endsAt`, with the turnaround gap added.
- Check and write in one MongoDB transaction that also updates the vehicle document. Without that, two transactions can both see a free calendar.
- The same `requestId` from the same customer returns the first booking (unique index).

### 4.4 Payments

- `POST …/payments` creates an order and answers with the provider’s `https` page. SeatGo never receives card details.
- A webhook with a checked signature is the only thing that marks a payment as paid. It must tolerate repeats. **It is not in the tables, because the frontend never calls it.**
- The payment page sends people back to `/rental/bookings/:code`. The app reads the state from the API and does not trust the address.
- Rent and deposit are separate records. Refunds and returned deposits point to the original payment.
- A payment that arrives after the hold has ended is refunded automatically.

## 5. Uploads

The app uses the existing three steps: sign, upload to Cloudinary, finalise. New purposes, all **private** except vehicle photos of rentals:

| Purpose | Kind | Limit | Who may open it |
|---|---|---|---|
| `assistance_photo` | JPEG, PNG, WebP | 5 MB | People in the request, admins. For service vehicles: owner, admins |
| `assistance_document` | also PDF | 10 MB | Owner, admins |
| `rental_vehicle_photo` | JPEG, PNG, WebP | 5 MB | Everyone, once the vehicle is approved |
| `rental_condition_photo` | JPEG, PNG, WebP | 5 MB | Customer, operator, admins of the booking |
| `rental_document` | also PDF | 10 MB | Owner, admins |

- Uploads of customers who are not drivers must be allowed for these purposes.
- Send a retention period for identity papers and delete them on time.
- Service-vehicle photos are private. The app shows them only when a temporary `url` is included in `photos`.

## 6. Notifications

- Store `kind: "assistance"` or `"rental"` and a `to` address inside the app, for example `/assistance/requests/SA…`, `/assistance/provider/jobs/SA…`, `/rental/bookings/SR…`, `/rental/operator/bookings/SR…`.
- Send the existing `notification` event to open pages. The app then reloads both services.
- The "Notify" column names who is told. These also need Web Push or SMS: a new offer, provider assigned, arrived, extra charge to approve, needs an operator, booking confirmed or declined, reminders, a damage claim.
- Texts must not contain full addresses, phone numbers or document names.

## 7. Turning a service on

1. Build the endpoints and test them on a local database.
2. Set `VITE_ASSISTANCE_API=on` or `VITE_RENTAL_API=on` for the client. Each works by itself.
3. Until then the pages say that the service is not open, and nothing is sent.

## 8. Field reference

This is the TypeScript the screens use. `?` means that the field may be left out.

### Shared

```ts
/** Shapes that Vehicle Assistance and Vehicle Rental share. Money is in whole rupees. Times are
 * epoch milliseconds. */

export interface GeoPoint {
  lat: number
  lng: number
}

export interface PriceLine {
  label: string
  amount: number
}

/** An estimate or a quote is not agreed. The kind always says which one it is. */
export interface Price {
  kind: 'estimate' | 'quote' | 'agreed' | 'final'
  lines: PriceLine[]
  total: number
}

export interface StatusEvent<Status extends string> {
  status: Status
  at: number
  actor: 'customer' | 'provider' | 'admin' | 'system'
  note?: string
}

export type ReviewStatus = 'unverified' | 'pending' | 'verified' | 'rejected'
export type ItemStatus = 'pending' | 'approved' | 'rejected'

/** A private paper. A temporary link is requested when someone opens it. */
export interface ServiceDocument {
  id: string
  kind: string
  status: ItemStatus
  /** YYYY-MM-DD. */
  expiresOn?: string
  rejectionReason?: string
  submittedAt: number
}

/** A paper that the API asks for. The list comes from the API, never from this app. */
export interface DocumentRequirement {
  kind: string
  label: string
  description?: string
  isRequired: boolean
  needsExpiry: boolean
}

export interface DocumentInput {
  kind: string
  fileId: string
  expiresOn?: string
}

export interface PhotoRef {
  id: string
  /** Missing for private photos. */
  url?: string
}

export interface PublicReview {
  id: string
  author: string
  rating: number
  comment?: string
  createdAt: number
}
export interface ReviewInput {
  rating: number
  comment?: string
}

export type CaseStatus = 'open' | 'in_review' | 'resolved' | 'dismissed'
export interface ServiceComplaint {
  id: string
  category: string
  description: string
  status: CaseStatus
  resolution?: string
  createdAt: number
}
export interface ComplaintInput {
  category: string
  description: string
}
export interface AdminComplaint extends ServiceComplaint {
  /** Code of the request or booking. */
  reference: string
  reporter: { id: string; name: string; role: 'customer' | 'provider' }
  against?: { id: string; name: string }
}
export type ComplaintDecision =
  | { status: 'in_review' }
  | { status: 'resolved' | 'dismissed'; resolution: string }

export interface PageRequest {
  page: number
  status?: string
  search?: string
}

export interface AuditRecord {
  id: string
  adminName: string
  action: string
  subject: string
  reason?: string
  createdAt: number
}

export interface ReportRow {
  label: string
  value: number
  unit: 'count' | 'rupees' | 'minutes' | 'percent'
}
```

`Page<Item>` is `{ items: Item[]; total: number; page: number; limit: number }`.

### Assistance

```ts
export type VehicleKind = 'two_wheeler' | 'auto' | 'car' | 'suv' | 'van' | 'bus' | 'truck'

/** A service as customers see it. The list and its prices are set by admins. */
export interface AssistanceService {
  key: string
  name: string
  description: string
  vehicleKinds: VehicleKind[]
  /** Towing needs to know where to. */
  needsDestination: boolean
  /** Near the given place, or unknown without one. */
  availability: 'available' | 'limited' | 'unavailable' | 'unknown'
  /** The least a customer pays, when a price is set. */
  callOutCharge?: number
}

export interface CustomerVehicle {
  id: string
  kind: VehicleKind
  model: string
  registration: string
  colour?: string
}
export type CustomerVehicleInput = Omit<CustomerVehicle, 'id'>

export interface AssistancePlace {
  /** Address or landmark in words. */
  landmark: string
  /** Town or area, worked out by the API. Safe to show to a provider before they accept. */
  area?: string
  pin?: GeoPoint
  accuracyM?: number
}
export type AssistancePlaceInput = Omit<AssistancePlace, 'area'>

export type AssistanceStatus =
  | 'searching'
  | 'needs_operator'
  | 'assigned'
  | 'en_route'
  | 'arrived'
  | 'in_progress'
  | 'loaded'
  | 'delivered'
  | 'completed'
  | 'closed'
  | 'no_provider'
  | 'cancelled'

export interface AssistanceInput {
  service: string
  vehicleId: string
  location: AssistancePlaceInput
  destination?: AssistancePlaceInput
  /** Whether the people are in a safe place. */
  isSafe: boolean
  description: string
  photoIds: string[]
  contact: { name: string; phone: string; alternatePhone?: string }
}
export type AssistanceEstimateInput = Pick<
  AssistanceInput,
  'service' | 'vehicleId' | 'location' | 'destination'
>
export interface AssistanceEstimate {
  /** Missing when no price is set. The provider then sends a quote. */
  price?: Price
  /** What the price does not cover, in the words of the price settings. */
  notes: string[]
  availability: AssistanceService['availability']
}

/** Work or parts beyond the agreed price. Counts only once the customer approves it. */
export interface ExtraCharge {
  id: string
  reason: string
  lines: PriceLine[]
  total: number
  status: 'waiting' | 'approved' | 'declined'
  requestedAt: number
}

export interface AssistanceHelper {
  id: string
  name: string
  photoUrl?: string
  rating: number
  jobsCompleted: number
  vehicle?: { model: string; registration: string }
  /** Only from assignment until the job ends. */
  phone?: string
  /** The last position the provider really sent. Never estimated. */
  position?: GeoPoint & { updatedAt: number }
  /** Only when it is measured by road. */
  etaAt?: number
}

export interface AssistanceRequest {
  /** Readable code, such as SAABC234. */
  id: string
  status: AssistanceStatus
  service: { key: string; name: string; needsDestination: boolean }
  vehicle: Omit<CustomerVehicle, 'id'>
  location: AssistancePlace
  destination?: AssistancePlace
  isSafe: boolean
  description: string
  photoIds: string[]
  contact: { name: string; phone: string; alternatePhone?: string }
  price?: Price
  /** Waits for the customer's answer. */
  quote?: { id: string; price: Price; note?: string; expiresAt: number }
  extras: ExtraCharge[]
  helper?: AssistanceHelper
  /** Shown to the customer when the provider arrives. */
  startCode?: string
  dispatch?: { wave: number; offersSent: number; startedAt: number }
  /** What cancelling costs at this moment. */
  cancellation: { isAllowed: boolean; charge: number; note?: string }
  cancelReason?: string
  cancelledBy?: 'customer' | 'provider' | 'admin'
  history: StatusEvent<AssistanceStatus>[]
  beforePhotoIds: string[]
  afterPhotoIds: string[]
  complaints: ServiceComplaint[]
  hasReview: boolean
  /** SeatGo's own number, for when nothing else helps. */
  supportPhone?: string
  createdAt: number
}

export interface CancelAssistanceInput {
  /** Free at every stage. */
  isEmergency: boolean
  reason?: string
}

/* Provider */

export interface ProviderSkill {
  key: string
  name: string
  status: ReviewStatus
  rejectionReason?: string
}

export interface WorkingHours {
  isAlwaysOpen: boolean
  opensAt?: string
  closesAt?: string
}

export interface AssistanceProviderInput {
  contactName: string
  businessName?: string
  phone: string
  email?: string
  address: string
  base: AssistancePlaceInput
  radiusKm: number
  hours: WorkingHours
  takesEmergencies: boolean
}

export interface VerificationEvent {
  id: string
  /** What was decided on, such as "Towing" or "Insurance". */
  subject: string
  status: ReviewStatus | ItemStatus
  reason?: string
  at: number
}

export interface AssistanceProvider extends AssistanceProviderInput {
  id: string
  photoUrl?: string
  status: ReviewStatus
  rejectionReason?: string
  isSuspended: boolean
  suspensionReason?: string
  isOnline: boolean
  skills: ProviderSkill[]
  documents: ServiceDocument[]
  requiredDocuments: DocumentRequirement[]
  history: VerificationEvent[]
  rating: number
  jobsCompleted: number
}

export interface AssistanceVehicleInput {
  type: string
  model: string
  registration: string
  capacityKg?: number
  canTow: boolean
  towCapacityKg?: number
  equipment?: string
  photoIds: string[]
}
export interface AssistanceVehicle extends Omit<AssistanceVehicleInput, 'photoIds'> {
  id: string
  photos: PhotoRef[]
  documents: ServiceDocument[]
  requiredDocuments: DocumentRequirement[]
  status: ItemStatus
  rejectionReason?: string
  /** Sent back with an admin's decision, so that nobody approves details they have not seen. */
  revision: number
}

/** No address, number or name: those come once the job is theirs. */
export interface DispatchOffer {
  id: string
  service: { key: string; name: string }
  description: string
  area: string
  distanceKm: number
  /** By road, or a straight line when the road distance is not known. */
  distanceKind: 'road' | 'straight_line'
  vehicleKind: VehicleKind
  isEmergency: boolean
  /** Missing when the provider has to quote. */
  earnings?: number
  expiresAt: number
}

export interface AssistanceJob {
  id: string
  status: AssistanceStatus
  service: { key: string; name: string; needsDestination: boolean }
  vehicle: Omit<CustomerVehicle, 'id'>
  description: string
  /** The exact place and number are there only while the job is under way. */
  location: AssistancePlace
  destination?: AssistancePlace
  customer: { name: string; phone?: string }
  isSafe: boolean
  photoIds: string[]
  price?: Price
  extras: ExtraCharge[]
  beforePhotoIds: string[]
  afterPhotoIds: string[]
  history: StatusEvent<AssistanceStatus>[]
  /** The customer has not answered the quote yet, so nobody should set off. */
  isQuotePending: boolean
  /** The provider's own complaints. */
  complaints: ServiceComplaint[]
  createdAt: number
}

export interface AssistanceEarnings {
  today: number
  month: number
  total: number
  jobs: { id: string; service: string; amount: number; completedAt: number }[]
}

export interface ProviderDashboard {
  offers: number
  activeJobId?: string
  completed: number
  earningsThisMonth: number
}

/* Admin */

export interface AssistanceStats {
  total: number
  active: number
  unassigned: number
  escalated: number
  completed: number
  cancelled: number
  providersOnline: number
  providersToCheck: number
  openComplaints: number
}

export interface AssistanceRow {
  id: string
  status: AssistanceStatus
  serviceName: string
  area: string
  customerName: string
  helperName?: string
  createdAt: number
}

export interface BoardRequest extends AssistanceRow {
  pin?: GeoPoint
  wave: number
  offersSent: number
  offersDeclined: number
  offerExpiresAt?: number
  /** Why nobody was found, in words. */
  failure?: string
}
export interface BoardProvider {
  id: string
  name: string
  skills: string[]
  isBusy: boolean
  /** Used for dispatch. Only staff see it. */
  position?: GeoPoint & { updatedAt: number }
}
export interface DispatchBoard {
  requests: BoardRequest[]
  providers: BoardProvider[]
}

export interface AdminAssistanceRequest extends AssistanceRequest {
  customer: { id: string; name: string; phone: string }
  offers: {
    id: string
    providerId: string
    providerName: string
    wave: number
    status: 'sent' | 'accepted' | 'declined' | 'expired' | 'withdrawn'
    sentAt: number
  }[]
}

export interface AssistanceProviderRow {
  id: string
  name: string
  businessName?: string
  area: string
  status: ReviewStatus
  isSuspended: boolean
  isOnline: boolean
  skillsToCheck: number
}
export interface AdminAssistanceProvider extends AssistanceProvider {
  vehicles: AssistanceVehicle[]
  performance: {
    offersReceived: number
    offersAccepted: number
    cancelled: number
    averageArrivalMinutes?: number
  }
}

export type SkillDecision = { status: 'verified' } | { status: 'rejected'; reason: string }
export type VehicleDecision =
  | { status: 'approved'; revision: number }
  | { status: 'rejected'; revision: number; reason: string }
export type SuspensionInput = { isSuspended: true; reason: string } | { isSuspended: false }

export interface AdminAssistanceServiceInput {
  name: string
  description: string
  vehicleKinds: VehicleKind[]
  needsDestination: boolean
  isActive: boolean
  /** Null removes the price. Providers then have to quote. */
  pricing: {
    callOut: number
    includedKm: number
    perKm: number
    serviceCharge: number
    nightCharge: number
  } | null
}
export interface AdminAssistanceService extends AdminAssistanceServiceInput {
  key: string
}

export interface AssistanceSettings {
  dispatch: {
    offerSeconds: number
    providersPerWave: number
    startRadiusKm: number
    maxRadiusKm: number
    maxWaves: number
  }
  cancellation: {
    freeMinutesAfterAssignment: number
    chargeAfterDeparture: number
    chargeAfterArrival: number
  }
  supportPhone?: string
}

export interface CoverageArea {
  id: string
  name: string
  isActive: boolean
  providersReady: number
}

export interface RefundRecord {
  id: string
  requestId: string
  customerName: string
  amount: number
  reason: string
  status: 'requested' | 'approved' | 'paid' | 'rejected'
  createdAt: number
}
```

### Rental

```ts
export interface RentalPlace {
  /** Address or landmark in words. */
  landmark: string
  pin?: GeoPoint
}

/** Set by admins. Customers see only the active ones. */
export interface RentalCategory {
  key: string
  name: string
  description: string
  seats: string
}

export interface RentalSearch {
  pickup: string
  destination?: string
  startsAt: number
  endsAt: number
  passengers: number
  category?: string
  maxPrice?: number
  transmission?: string
  hasAc?: boolean
  minRating?: number
  onlyAvailable?: boolean
  page: number
}

export type Transmission = 'manual' | 'automatic'
export type Fuel = 'petrol' | 'diesel' | 'cng' | 'electric' | 'hybrid'

export interface RentalListing {
  id: string
  name: string
  category: { key: string; name: string }
  seats: number
  luggage: number
  hasAc: boolean
  transmission?: Transmission
  /** Only vehicles with a chauffeur can be booked until self-drive is approved. */
  hasChauffeur: boolean
  operator: { id: string; name: string; rating: number; isVerified: boolean }
  photos: PhotoRef[]
  /** Missing until someone has rated it. */
  rating?: number
  isAvailable: boolean
  /** For the searched dates. Missing without dates. */
  price?: Price
}

export interface RentalTerms {
  /** Sent back when the customer agrees, so that it is clear what they agreed to. */
  version: string
  includedKm: number
  includedHours: number
  extraKm: number
  extraHour: number
  fuelPolicy: string
  tollPolicy: string
  cancellation: string[]
  rules: string[]
}

export interface RentalVehicleDetails extends RentalListing {
  description?: string
  year: number
  fuel: Fuel
  operator: RentalListing['operator'] & { bookings: number; since: number; about?: string }
  chauffeur?: string
  terms: RentalTerms
  deposit: number
  reviews: PublicReview[]
}

export interface RentalQuoteInput {
  vehicleId: string
  startsAt: number
  endsAt: number
  pickup: RentalPlace
  destination?: RentalPlace
}
export interface RentalQuote {
  id: string
  isAvailable: boolean
  price: Price
  /** Held apart from the price and given back after the trip. */
  deposit: number
  notes: string[]
  expiresAt: number
}

export interface RentalBookingInput extends RentalQuoteInput {
  /** Made once per attempt. The API must not book twice for the same one. */
  requestId: string
  quoteId: string
  service: 'chauffeur'
  returnTo?: RentalPlace
  passengers: number
  notes?: string
  customer: { name: string; phone: string; email?: string }
  termsVersion: string
}

export type RentalStatus =
  | 'pending_payment'
  | 'pending_approval'
  | 'confirmed'
  | 'handed_over'
  | 'overdue'
  | 'returned'
  | 'inspected'
  | 'disputed'
  | 'closed'
  | 'expired'
  | 'declined'
  | 'cancelled'
  | 'no_show'

export type ConditionStage = 'pickup' | 'return'
export interface ConditionInput {
  odometerKm: number
  fuelPercent: number
  /** Damage that is there already. */
  marks?: string
  checklist: string[]
  photoIds: string[]
}
export interface ConditionReport extends ConditionInput {
  recordedAt: number
  /** Missing until the customer has looked at it. */
  customerAnswer?: { isAgreed: boolean; comment?: string; at: number }
}

export interface RentalExtension {
  id: string
  endsAt: number
  price?: Price
  status: 'requested' | 'approved' | 'paid' | 'declined' | 'expired'
}
export interface ExtensionCheck {
  isAvailable: boolean
  price?: Price
}

export interface DamageClaimInput {
  description: string
  amount: number
  photoIds: string[]
}
export interface DamageClaim extends DamageClaimInput {
  id: string
  status: 'submitted' | 'accepted' | 'contested' | 'decided' | 'withdrawn'
  response?: string
  decision?: { amount: number; reason: string; at: number }
  createdAt: number
}

export interface PaymentRecord {
  id: string
  kind: 'rent' | 'deposit' | 'extension' | 'extra' | 'refund' | 'deposit_return' | 'damage'
  amount: number
  status: 'pending' | 'paid' | 'failed' | 'refunded'
  createdAt: number
}
/** What has to be paid now. */
export interface PaymentDue {
  id: string
  kind: 'booking' | 'extension' | 'extra'
  rent: number
  deposit: number
  total: number
  expiresAt?: number
}

export interface RentalBooking {
  /** Readable code, such as SRABC234. */
  id: string
  status: RentalStatus
  vehicle: { id: string; name: string; registration?: string; photo?: PhotoRef; category: string }
  startsAt: number
  endsAt: number
  pickup: RentalPlace
  destination?: RentalPlace
  returnTo?: RentalPlace
  passengers: number
  notes?: string
  customer: { name: string; phone?: string; email?: string }
  operator: { id: string; name: string; rating: number; phone?: string }
  chauffeur?: { name: string; phone?: string }
  price: Price
  deposit: { amount: number; status: 'due' | 'held' | 'returned' | 'partly_kept' | 'none' }
  due?: PaymentDue
  payments: PaymentRecord[]
  refund?: { amount: number; status: 'requested' | 'approved' | 'paid' | 'rejected' }
  condition: Partial<Record<ConditionStage, ConditionReport>>
  extensions: RentalExtension[]
  claims: DamageClaim[]
  complaints: ServiceComplaint[]
  history: StatusEvent<RentalStatus>[]
  cancellation: { isAllowed: boolean; charge: number; note?: string }
  cancelReason?: string
  reviewed: { operator: boolean; vehicle: boolean }
  createdAt: number
}

export type IdentityField = 'fullName' | 'dateOfBirth' | 'address'
export type RenterIdentity = Partial<Record<IdentityField, string>>
/** The API decides what is asked for. Nothing else is collected. */
export interface RenterVerification {
  status: ReviewStatus
  rejectionReason?: string
  identityFields: IdentityField[]
  identity: RenterIdentity
  requirements: DocumentRequirement[]
  documents: ServiceDocument[]
}

/* Operator */

export interface OperatorInput {
  kind: 'individual' | 'business'
  contactName: string
  businessName?: string
  phone: string
  email?: string
  address: string
  areas: string[]
  about?: string
}
export interface VerificationEvent {
  id: string
  subject: string
  status: ReviewStatus | ItemStatus
  reason?: string
  at: number
}
export interface RentalOperator extends OperatorInput {
  id: string
  photoUrl?: string
  status: ReviewStatus
  rejectionReason?: string
  isSuspended: boolean
  suspensionReason?: string
  documents: ServiceDocument[]
  requiredDocuments: DocumentRequirement[]
  history: VerificationEvent[]
  rating: number
}

export interface RentalVehicleInput {
  category: string
  name: string
  registration: string
  year: number
  seats: number
  luggage: number
  hasAc: boolean
  transmission: Transmission
  fuel: Fuel
  description?: string
  hasChauffeur: boolean
  chauffeur?: string
  photoIds: string[]
}
export type RentalVehicleStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'paused' | 'suspended'
export interface RentalVehicle extends Omit<RentalVehicleInput, 'photoIds'> {
  id: string
  photos: PhotoRef[]
  documents: ServiceDocument[]
  requiredDocuments: DocumentRequirement[]
  status: RentalVehicleStatus
  rejectionReason?: string
  revision: number
  hasRates: boolean
}

export interface RatePackage {
  name: string
  hours: number
  km: number
  price: number
}
/** Left out means not offered. */
export interface RentalRates {
  hourly?: number
  daily?: number
  weekly?: number
  packages: RatePackage[]
  includedKmPerDay: number
  extraKm: number
  extraHour: number
  chauffeurPerDay: number
  deposit: number
}

export interface CalendarBlockInput {
  kind: 'maintenance' | 'manual'
  startsAt: number
  endsAt: number
  note?: string
}
export interface CalendarBlock extends Omit<CalendarBlockInput, 'kind'> {
  id: string
  kind: 'hold' | 'booking' | 'maintenance' | 'manual'
  bookingId?: string
}

export interface OperatorBooking extends RentalBooking {
  renterStatus: ReviewStatus
}

export interface RentalTransaction extends PaymentRecord {
  bookingId: string
}
export interface OperatorFinance {
  bookings: number
  completed: number
  earnings: number
  pendingSettlement: number
  depositsHeld: number
  refunds: number
  damageClaims: number
  transactions: RentalTransaction[]
}

/* Admin */

export interface RentalStats {
  operators: number
  verifiedOperators: number
  operatorsToCheck: number
  rentersToCheck: number
  vehicles: number
  vehiclesToCheck: number
  papersExpiring: number
  activeBookings: number
  upcomingBookings: number
  overdueBookings: number
  cancelledBookings: number
  openClaims: number
  openComplaints: number
  revenue: number
  commission: number
  transactions: number
}
export interface OperatorRow {
  id: string
  name: string
  businessName?: string
  kind: OperatorInput['kind']
  status: ReviewStatus
  isSuspended: boolean
  vehicles: number
}
export interface AdminRentalOperator extends RentalOperator {
  vehicles: { id: string; name: string; registration: string; status: RentalVehicleStatus }[]
}
export interface RentalVehicleRow {
  id: string
  name: string
  registration: string
  operatorName: string
  status: RentalVehicleStatus
  /** YYYY-MM-DD of the paper that ends first. */
  nextExpiry?: string
}
export interface AdminRentalVehicle extends RentalVehicle {
  operator: { id: string; name: string }
  rates?: RentalRates
}
export interface RenterRow {
  id: string
  name: string
  status: ReviewStatus
  submittedAt?: number
}
export interface AdminRenter extends RenterVerification {
  id: string
  name: string
  phone: string
}
export interface RentalBookingRow {
  id: string
  status: RentalStatus
  vehicleName: string
  customerName: string
  operatorName: string
  startsAt: number
  endsAt: number
  total: number
  paymentStatus: PaymentRecord['status']
}
export interface ClaimRow {
  id: string
  bookingId: string
  operatorName: string
  customerName: string
  amount: number
  status: DamageClaim['status']
  createdAt: number
}
export interface AdminPayment extends RentalTransaction {
  customerName: string
}
export interface RentalRefund {
  id: string
  bookingId: string
  customerName: string
  amount: number
  reason: string
  status: 'requested' | 'approved' | 'paid' | 'rejected'
  createdAt: number
}
export interface AdminRentalCategory extends RentalCategory {
  isActive: boolean
}
export interface RentalSettings {
  terms: string
  cancellation: { freeHoursBefore: number; laterChargePercent: number; noShowChargePercent: number }
  commissionPercent: number
  booking: {
    minNoticeHours: number
    maxDays: number
    paymentMinutes: number
    turnaroundMinutes: number
  }
  renterDocuments: DocumentRequirement[]
}
```
