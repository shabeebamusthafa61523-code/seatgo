# SeatGo: shared payments, deposits and refunds

**Status: design, waiting for approval. Nothing here is implemented.** 30 December 2026, branch `goods2` at `00a1170`.

**Settlements, payouts and live online payments are blocked** until the questions in `SEATGO_PAYMENT_GATEWAY_DECISIONS.md` are answered. Where the two documents differ, that one applies.

## 1. Audit of what exists

### Working tree

97 changed or new entries (189 files). They hold the uncommitted Assistance backend and job scheduler, the Assistance and Rental screens, and reports. No payment code is among them. Server baseline checked today: 138 of 138 tests pass, TypeScript and ESLint are clean.

### Payment code

`models/Payment.ts` is a schema that nothing uses. It cannot serve as it is:

- It points only to ride bookings and needs a `driver`.
- It allows one payment per booking, so no retry, extra charge, extension or deposit.
- It stores rupees and has no gateway order, idempotency key or partial refund.
- **Its unique index would break a changed model.** Tested: after dropping the `booking` field, the second payment is refused (`E11000 ... booking_1 dup key: { booking: null }`). The index probably also exists in the deployed database, because the server builds all indexes at startup.

`GET /admin/assistance/refunds` always returns an empty list. The Rental backend does not exist.

### Money fields today (all in rupees)

| Service | Amount | Fixed when | Can change later |
|---|---|---|---|
| Rides | `Booking.totalFare` | Booking is made | No |
| Goods | `GoodsBooking.confirmedPrice.total` | Fixed price accepted or quote chosen | Yes. A driver who gives up removes it, and the next driver may have another price |
| Assistance | `AssistanceRequest.priceTotal` | Quote accepted | Yes. Approved extras and `adjustPrice` by an admin, even after closing |
| Assistance | `cancellationFeeRs` | Cancellation | No. It is recorded but never collected |

No service records whether something was paid.

### Reusable

- `requireAuth` (reads the account each time), `requireRole`, ownership checks by query.
- `inTransaction`, `AppError`, Zod validation, paging.
- `recordAudit` (inside the transaction), saved plus live notifications.
- `job.service.ts`: persistent jobs with locks and retries.
- `moveBooking` in Goods: the pattern for safe status changes.
- Password check and its rate limit, for confirming money actions.

### Conflicts and problems found

1. **JSON is parsed before every route.** Webhook signatures need the original bytes, so the webhook route must come before `express.json()`.
2. **Assistance changes are not in transactions.** Admin cancellation saves without checking the status again. Tested: a cancellation based on an old read overwrites `completed`. This must be fixed before money depends on it.
3. **`adjustPrice` writes no audit entry.** Changing a price after payment must be audited and lead to a balance or a refund.
4. **`scheduleJob` cannot join a transaction.** A crash between saving and scheduling would lose the job. A regular sweep must find unfinished work in the database.
5. **Cancellation messages say "You have nothing to pay".** That is wrong for someone who has paid.
6. **The general admin activity list hides only Goods actions.** Assistance actions already appear there, and payment actions would too.
7. **The admin PIN signs in as the newest admin**, and may have only 4 characters. That is too weak for refunds and payouts, and the audit log would name the wrong person.
8. **The Rental screens expect a `checkoutUrl`.** Razorpay Checkout works with an order and a script in the page. See section 9.
9. Goods has no way to ask for an additional charge.

## 2. Architecture

```
Ride / Goods / Assistance / (Rental later)
        |  adapter: who pays, what is due, may it be paid, what happens after
        v
payment.service   refund.service   deposit.service   payout.service
        |                 one transaction each
        v
PaymentAccount (balance and lock)  Payment  Refund  LedgerEntry
        |  after the transaction
        v
gateway (Razorpay | local test gateway)  <-- webhook --> WebhookEvent
        ^
        jobs: process events, send refunds, reconcile, expire
```

- **One engine, small adapters.** The engine knows nothing about rides or goods. Each adapter answers four questions: who is payer and payee, what is due, is payment allowed now, and which notification link applies.
- **The server works out every amount.** Clients send no amounts, except an admin or provider entering a refund or claim.
- **The gateway is never called inside a transaction.** First the intention is saved, then the gateway is called with an idempotency key, then the result is saved. A sweep repeats unfinished steps.
- **Paying online stays optional.** Cash works as today, and no existing endpoint starts to require payment.
- **`PaymentAccount` is an addition to your list.** There is one per booking. It holds the balance and is the lock for simultaneous changes, so the four booking models stay unchanged.
- **No new package.** Razorpay's REST API is called with `fetch`, signatures use `node:crypto`.

### Razorpay

It fits: UPI, cards and net banking, Orders, partial refunds, signed webhooks, test mode, and Route for paying linked accounts. Consequences for the design:

- Webhooks can come twice, late and in any order. They need an answer within 5 seconds, so they are saved first and processed afterwards. `x-razorpay-event-id` is unique per event.
- One order can have a failed attempt and then a successful one. A failure is therefore never final.
- A payment that is only authorised can be held for at most 3 days. **Deposits must be captured and refunded, not only authorised.**
- Refunds accept `X-Refund-Idempotency`. After a timeout, the same key is sent again.
- Route requires more than ₹40 lakh domestic turnover (or ₹5 lakh export) and Razorpay's approval.
- Normal refunds fail for payments older than 6 months, and need enough balance.

## 3. Database design

Amounts are whole **paise** in fields ending in `Paise`. The adapter converts rupees once.

**PaymentAccount** (one per booking)
`service`, `targetId`, `targetCode`, `payer`, `payee`, `duePaise`, `paidPaise`, `refundedPaise`, `depositDuePaise`, `depositHeldPaise`, `depositReleasedPaise`, `depositDeductedPaise`, `revision`
Unique: `service + targetId`.

**Payment** (new collection `service_payments`; the old `payments` collection and its index stay untouched)
`code`, `account`, `service`, `targetId`, `targetCode`, `payer`, `payee`, `purpose` (booking, extra, extension, cancellation_fee, damage), `sourceRef`, `chargePaise`, `depositPaise`, `currency`, `method` (cash, online), `status`, `gateway`, `gatewayOrderId`, `gatewayPaymentId`, `gatewayMethod`, `idempotencyKey`, `attempts[]`, `expiresAt`, `paidAt`, `confirmedBy`, `refundReservedPaise`, `refundedPaise`, `history[]`, `revision`
Unique: `code`; `gatewayOrderId`; `gatewayPaymentId`; `payer + idempotencyKey`; one open payment per account, purpose and `sourceRef`.

**Refund**
`code`, `payment`, `account`, `part` (charge, deposit), `amountPaise`, `reason`, `source` (cancellation, admin, deposit_release, overpayment), `sourceRef`, `status`, `requestedBy`, `decidedBy`, `method` (gateway, manual), `gatewayRefundId`, `idempotencyKey`, `attempts`, `failure`, `processedAt`
Unique: `code`; `gatewayRefundId`; `idempotencyKey`; `payment + source + sourceRef`.

**LedgerEntry** (only ever added)
`journalKey`, `line`, `ledger`, `debitPaise`, `creditPaise`, `service`, `account`, `payment`, `refund`, `payout`, `at`
Ledgers: `gateway`, `cash_with_provider`, `customer_deposits`, `provider_payable`, `platform_revenue`, `gateway_fees`, `refunds_payable`.
Unique: `journalKey + line`. Every journal must balance. Mistakes are corrected by a reversing journal.

**PayoutAccount**
`user`, `services`, `holderName`, `gatewayAccountId`, `last4`, `status` (pending, verified, disabled), `verifiedBy`. Full bank account numbers are never stored.

**Payout**
`code`, `payee`, `payoutAccount`, `amountPaise`, `entries[]`, `status`, `method` (manual, gateway), `reference`, `idempotencyKey`, `createdBy`, `approvedBy`, `history[]`
Unique: `code`; `idempotencyKey`; `reference`; a ledger entry belongs to one payout only.

**WebhookEvent**
`gateway`, `eventId`, `type`, `entityIds`, `amountPaise`, `gatewayStatus`, `status` (received, processed, ignored, failed), `attempts`, `error`, `receivedAt`, `processedAt`
Unique: `gateway + eventId`. Only these fields are kept, not the full message with contact details.

Also: new `AuditLog` actions `payment.*`, `refund.*`, `deposit.*`, `payout.*`, and a notification kind `payment`. The current client may not know that kind, so notifications use the service's own kind at first.

## 4. API plan

All under `/api`. Existing endpoints keep their shape.

| Method and path | Who | Purpose |
|---|---|---|
| `GET /payments/:service/:code` | Payer or payee | Balance, payments, refunds, deposit |
| `POST /payments/:service/:code/orders` | Payer | Create or return the open order. Needs `Idempotency-Key` |
| `POST /payments/:service/:code/cash` | Payer | Choose cash |
| `POST /payments/:service/:code/cash/received` | Payee | Confirm that cash was received |
| `GET /payments` | Payer | Own payments |
| `GET /payments/by-id/:paymentCode` | Payer or payee | Status of one payment |
| `POST /payments/by-id/:paymentCode/verify` | Payer | Check signature, then ask the gateway |
| `POST /payments/by-id/:paymentCode/refund-requests` | Payer | Ask for a refund |
| `GET /refunds/:refundCode` | Payer or payee | Status of a refund |
| `GET /payouts`, `GET/PUT /payouts/account` | Payee | Own payouts and payout account |
| `POST /webhooks/razorpay` | Razorpay, by signature | Receive events |
| `GET /admin/payments/dashboard` | Admin | Totals and open problems |
| `GET /admin/payments`, `/:paymentCode` | Admin | Transactions, also only failed ones |
| `POST /admin/payments/:paymentCode/refunds` | Admin, password | Full or partial refund |
| `GET /admin/refunds`, `PATCH /admin/refunds/:refundCode` | Admin, password | Approve, reject, retry |
| `GET /admin/deposits` | Admin | Held deposits and what blocks a release |
| `POST /admin/deposits/:service/:code/release` | Admin, password | Release |
| `POST /admin/deposits/:service/:code/deductions` | Admin, password | Keep a part, with claim and reason |
| `GET/POST /admin/payouts`, `PATCH /admin/payouts/:payoutCode` | Admin, password | Create, approve, record result |
| `PATCH /admin/payout-accounts/:id` | Admin, password | Verify or disable |
| `GET /admin/reconciliation`, `POST .../run` | Admin | Differences between SeatGo and gateway |
| `GET /admin/payments/audit` | Admin | Financial audit history |

Deposits are collected with the rental's order, so the customer pays once.

Errors keep today's shape. 400 invalid, 401, 403, 404 (also for other people's payments), 409 changed or already paid, 429, 502 gateway problem, 503 payments not configured.

## 5. States

### Online payment

```
created --> authorized --> captured
   |  \          |            ^
   |   \-------- | -----------|   captured directly
   v             v            |
 failed ------------------> (a later attempt succeeds)
   |
   v
 expired / cancelled --late capture--> captured, then refunded if nothing is due any more
```

`captured` is the only state that counts as paid, and it never goes back. Refunds do not change it: the refunded amount is kept next to it.

### Cash

```
cash_due --payee confirms--> cash_received
    \--customer pays online or booking is cancelled--> cancelled
```

### Refund

```
requested --> approved --> processing --> processed
    |                         |  ^
    v                         v  | retry
 rejected                    failed
```

The amount is reserved when the refund is created and given back when it is rejected. A failed refund keeps its reservation until an admin retries or closes it.

### Deposit

```
due --captured--> held --booking finished, no open claim or dispute--> released
                    |--decided claim--> partly deducted, rest released
                    |--decided claim--> fully deducted
```

### Payout

```
draft --> approved --> paid
   |          \--> failed --> approved (new key)
   v
cancelled
```

## 6. The four services

| | Rides | Goods | Assistance | Rental |
|---|---|---|---|---|
| Online payment possible | From `confirmed` | From `confirmed` | From `completed`, when the price is final | When Rental exists |
| Cash confirmed by | Driver, after completion | Driver, from `delivered` | Provider, from `completed` | - |
| Price changes after payment | - | New driver: difference is charged or refunded | `adjustPrice`: same | Extension: own payment |
| Provider, driver or admin cancels | Full refund | Full refund | Nothing was paid yet | Full refund |
| Customer cancels | Full refund before the ride starts | Full refund before pickup | Existing fee is collected | Needs a decision |
| Changes to existing code | 4 cancellation places, texts | Cancel, driver gives up, new extras flow | Transactions, cancel, `adjustPrice` | New backend |

- **Goods extras:** the driver asks, the customer approves, as in Assistance. Unapproved charges are never due.
- **Rental:** deposits, deductions and extensions are built in the engine and tested with a test-only adapter. They cannot be used by customers until the Rental backend exists.

## 7. Security risks

| Risk | Protection |
|---|---|
| Browser claims a payment succeeded | Signature with the order ID from our database, then status, amount, currency and order are read from the gateway |
| Forged webhook | HMAC over the original bytes, constant-time comparison, no processing without a secret |
| Repeated or late webhook | Unique event ID, state rules, unique ledger key |
| Webhook lost | Sweep of open payments and refunds, reconciliation |
| Paying twice | One open payment per purpose, idempotency key. A second capture is refunded |
| Refunding too much, or twice at once | Reservation in a transaction on the payment, unique source |
| Crash between saving and gateway | Intention is saved first, same key is repeated |
| Stolen admin session or PIN | Money actions ask for the account password. PIN should be removed or made long before going live |
| One admin acts alone | Creator and approver are recorded. Two different people can be required for payouts |
| Payee confirms cash wrongly | Customer is notified and can complain. Confirmation is audited |
| Seeing other people's payments | Ownership in the query, 404 |
| Card data | Entered only at Razorpay. Never received, stored or logged |
| Keys leak | Environment only, never logged. The GitHub repository is public |
| Live keys used by accident | `rzp_live_` keys are refused unless live mode is switched on separately |
| Rate limits in memory | Enough for one server. Needs a shared store for several |

## 8. Law and accounting: needs professional advice

- Collecting money for drivers and operators and paying it out can fall under the RBI's rules for payment aggregators (Master Direction of 15 September 2025). This may concern collecting the money, not only paying it out. Get written advice before the first live payment.
- GST, tax deducted at source, invoices, and how long deposits may be kept.
- Terms for cancellation, refunds and damage.

## 9. Work for the frontend

- Load Razorpay's checkout script, open it with the order, then call `verify`. The Rental contract must change from `checkoutUrl` to order details.
- Show "being confirmed" until the server says `captured`.

## 10. Stages

After every stage: all tests, TypeScript, ESLint.

1. **C1 Base:** models, state rules, ledger, settings, gateway interface and local test gateway. No routes.
2. **C2 Payments:** orders, verification, webhooks, cash, jobs, for Rides.
3. **C3 Refunds:** refunds and cancellations for Rides, including texts.
4. **C4 Goods and Assistance:** adapters, transactions in Assistance, Goods extras.
5. **C5 Deposits:** engine and admin decisions, tests only. **Payouts and settlements are not built** until gate 4 of the decisions document.
6. **C6 Admin and documents:** dashboard, reconciliation, audit, API reference, test report.

Automated tests use the local test gateway, which signs messages as Razorpay does. A real sandbox check also needs `rzp_test_` keys and a reachable webhook address. Until then it will be reported as not done.

## 11. Decisions

| # | Question | Recommendation |
|---|---|---|
| 1 | Customer cancels before the ride starts or the goods are collected | Full refund, no fee, because no fee was ever announced |
| 2 | Refunds after cancellation | Sent automatically when the rule says "full". Everything else is decided by an admin |
| 3 | Rental deposit | Captured, then refunded. Released only by an admin at first |
| 4 | Payouts | None for now. The earlier idea of paying providers outside SeatGo is withdrawn, because it assumes that SeatGo may hold their money |
| 5 | SeatGo's commission | None is recorded until you set a rate |
| 6 | Goods additional charges | Build the approval flow |
