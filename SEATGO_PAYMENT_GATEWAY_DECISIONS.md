# SeatGo: payment gateway decisions

**Status: for business and legal review. Nothing is implemented.** 30 December 2026. Belongs to `SEATGO_PAYMENT_ARCHITECTURE.md`.

This document describes what the sources say and which questions remain. It is not legal advice. "Proposal" means a suggestion that needs approval.

## 1. Summary

1. **Whether SeatGo may collect money for its providers is open.** Taking customers' money and passing it on resembles the RBI's definition of a payment aggregator. This affects online collection itself, not only payouts.
2. **Razorpay Route fits the marketplace best, but has an entry condition:** more than ₹40 lakh domestic turnover (or ₹5 lakh export) in the current or previous financial year, and Razorpay's approval of the use case.
3. **Without Route, Razorpay describes a two-step flow:** all money settles to SeatGo, and SeatGo pays the providers. That Razorpay describes it does not show that it is lawful for SeatGo. A lawyer must confirm it.
4. **Proposal:** build payments and refunds in test mode now. Keep cash as the only live method. Build no settlement or payout code until section 8 is answered.

## 2. Razorpay integration

### Payment

1. The customer asks to pay. The server works out the amount in paise and saves a payment.
2. The server creates the order (`POST /v1/orders`). `receipt` is our payment code: at most 40 characters and unique.
3. The client opens Checkout with the key ID and order ID.
4. Checkout returns `razorpay_payment_id`, `razorpay_order_id` and `razorpay_signature`. The client sends them to the server.
5. The server computes HMAC-SHA256 of `order_id|payment_id` with the key secret. **The order ID comes from our database**, as Razorpay requires.
6. A valid signature is not enough. The server reads the payment from Razorpay and checks order, amount, currency and `captured`.
7. A webhook does the same independently. Whichever comes first wins, the second changes nothing.

| Case | Handling |
|---|---|
| Attempt fails | Recorded. The order stays open for another attempt |
| Customer closes the page | Webhook, then a sweep that asks Razorpay |
| Status arrives late | Razorpay itself asks banks for up to 3 days. A late payment that is no longer due is refunded |
| Never captured | Razorpay refunds it after at most 3 days. We use automatic capture |
| Invalid signature | Refused and recorded. Nothing is marked as paid |
| Amount or currency differs | Not marked as paid. Shown to an admin |

### Webhooks

- `X-Razorpay-Signature` is an HMAC-SHA256 of the **unparsed** body with the separate webhook secret.
- `x-razorpay-event-id` is stored under a unique index. A manual resend from the dashboard gets a new ID, so state rules and ledger keys must also prevent double effects.
- We must answer within 5 seconds: check, save, answer 200, process afterwards.
- Failed deliveries are repeated for 24 hours. **Then Razorpay switches the webhook off**, and someone must switch it on again. An alert address must be set, and the sweep covers the gap.
- Order is not guaranteed. After changing the secret, old events still need the old one, so two secrets are accepted for a while.
- `localhost` and several tunnel services, such as ngrok.io, are refused. A sandbox test needs another tunnel or a test server.

### Keys

Separate variables for key ID, key secret and webhook secret. `rzp_live_` keys are refused unless live mode is switched on separately. Automated tests never contact Razorpay.

## 3. Refund idempotency

Razorpay supports `X-Refund-Idempotency` for refunds in India. Keys have at least 10 characters: letters, digits, hyphen, underscore. How long a key is remembered is not stated, so we do not rely on it alone.

| Layer | Protection |
|---|---|
| 1 | One refund per payment, source and source reference (unique index) |
| 2 | The amount is reserved on the payment in a transaction, so refunds together never exceed what was captured |
| 3 | `X-Refund-Idempotency` is made from our refund ID and is the same for every retry |
| 4 | `receipt` is our refund code. Razorpay refuses the same receipt twice for one payment |
| 5 | After an unclear result, we first read the payment's refunds and look for our receipt. Only then do we send again |
| 6 | The gateway's refund ID is unique in our database |

- The amount is always sent, also for full refunds.
- `409` "in progress": try again later with the same key. `409` "different request" or `400` for a changed body: stop and tell an admin. The page names both codes for that case.
- A new key is used only after Razorpay reports `failed`.
- States: `pending`, `processed`, `failed`. Some accounts never report `pending`, so a refund may be `processed` at once.
- **Refunds come out of SeatGo's Razorpay balance.** If it is too low, the refund is refused. We keep it waiting, warn an admin and retry.
- **Normal refunds fail for payments older than 6 months.** This limits long rentals with a deposit (section 6).
- Money goes back to the original payment method. RBI paragraph 10(f) allows another method only on the payer's specific instruction, and only one of the same payer.

## 4. Route compared with payouts

| | Route | RazorpayX payouts |
|---|---|---|
| Idea | A customer's payment is split among linked accounts | SeatGo sends money from its own business account |
| Who holds the provider's share | Stays with Razorpay until settled | SeatGo, after settlement |
| Entry condition | Over ₹40 lakh turnover, approved use case | Separate company and separate onboarding |
| Provider must | Be the one who serves the customer. Bank account checked with a small transfer | Have a bank account or UPI ID |
| Holding money | `on_hold` without end, or `on_hold_until`, then next business day | SeatGo simply waits |
| Refund after sharing | Transfer must be reversed. Needs enough balance in the linked account | SeatGo must get the money back from the provider |
| Partial refund | `reverse_all` does not work. Each transfer is reversed separately | As above |
| Double transfers | The page read shows no idempotency header. We must check existing transfers before a retry | `X-Payout-Idempotency` required since 15 March 2025 |
| Regulatory fit | Closest to the RBI's rule for third parties | Must be confirmed by a lawyer |

**Is Route right for SeatGo?** Its model fits: a driver, transporter, mechanic or rental operator serves the customer directly. Open: SeatGo's turnover, whether individuals without a business can be linked, fees, and how long money may be held.

### Payout idempotency, if payouts are ever used

- One key per payout: 4 to 36 characters, made from our payout ID. The same key and the same body for every retry. A changed body is refused.
- No second payout for the same earnings: each ledger entry can belong to one payout only.

| RazorpayX state | Meaning | SeatGo |
|---|---|---|
| `pending`, `queued`, `scheduled`, `processing` | Not finished. `queued` means too little balance. `processing` can last to T+3 working days | Processing. **Never send again** |
| `processed` | Final | Paid |
| `reversed`, `failed` | Final, money returned or never sent | Failed. A new payout with a new key, after a person checked it |
| `rejected`, `cancelled` | Final | Cancelled |

The page also describes a move between `failed` and `reversed`. Both therefore count as "not paid".

## 5. Who could collect the money

| Model | Flow | For | Against |
|---|---|---|---|
| **A. Cash** | Customer pays the provider | Works today. SeatGo holds nothing | No online payment. Commission must be billed. Not usable for rental deposits held by SeatGo |
| **B. Route** | Razorpay collects and splits | Best fit | Entry condition |
| **C. Two steps** | Razorpay pays SeatGo, SeatGo pays providers | No turnover condition by Razorpay | SeatGo holds other people's money. Highest legal uncertainty |
| **D. Provider's own account** | Customer pays the provider's own gateway account | SeatGo holds nothing | Every provider needs onboarding. Refunds depend on the provider. Not researched yet |
| **E. SeatGo as seller** | SeatGo sells the ride and buys the service from the provider | Clear payment flow | Changes liability, tax and contracts completely |

**Proposal:** A for launch. B as soon as the condition is met. C, D or E only after written legal advice. The code of the first stages works for B, C and E. D would need changes.

## 6. Settlement architecture (design only, not to be built yet)

```
captured --> earned --> eligible --> released --> settled
               |            |
               '-- blocked --'   open complaint, refund, claim, suspension, unverified account
```

- `earned`: the service is completed. `eligible`: the waiting time has passed and nothing blocks it.
- Earnings, commission, deposits and fees are separate ledger accounts. A deposit is never income and never part of a provider's earnings until a claim is decided.
- With Route, `released` ends the hold. Without Route, this step stays unavailable.
- Cash was already received by the provider. It is never settled again. RBI paragraph 18(b) excludes cash on delivery from the escrow account.

**Deposits.** A payment can stay authorised for at most 3 days, so a deposit must be captured and later refunded. Holding it for weeks is therefore holding customer money. Neither the RBI text nor the Razorpay pages say whether that is allowed or for how long. Because refunds fail after 6 months, the proposal is to refuse online deposits for rentals that could end later than that.

## 7. The ten decisions

| # | Decision | Proposal | Approval |
|---|---|---|---|
| 1 | Merchant of record | Provider is the seller, SeatGo the marketplace. RBI's definition of merchant includes marketplaces, so SeatGo could be Razorpay's merchant without being the seller | Lawyer, tax adviser, Razorpay |
| 2 | Who collects | The provider, in cash, at launch. Online: Razorpay, model B | Owner, lawyer |
| 3 | Who is responsible for refunds | SeatGo decides and starts them. The provider's share is taken back if the provider caused it. Who bears gateway fees is open | Owner, lawyer |
| 4 | Provider earnings | Agreed price plus approved extras, minus commission, minus refunds of the charge. Fixed per booking when the price is agreed | Owner |
| 5 | When funds can be released | After completion plus a waiting time, with nothing blocking. The length is open | Owner, Razorpay |
| 6 | Commission | Percentage of the charge, never of the deposit. Rate copied onto the booking. Rounded once, to whole paise. **No rate is assumed.** Must be told to providers | Owner, tax adviser |
| 7 | Cancellation charges | Rides and goods: full refund before start or pickup. Assistance: the existing fee. Rental: open. Whether the fee belongs to the provider is open | Owner, lawyer |
| 8 | Deposits | Captured with the booking, separate in the ledger, released by an admin after return, inspection and no open claim | Owner, lawyer, Razorpay |
| 9 | Damage disputes | Below | Owner, lawyer |
| 10 | Suspended provider with money waiting | Release stops, money is not forfeited. Customers are refunded first. A named admin decides with a reason and a deadline. Then release or offset as the contract allows | Owner, lawyer |

**Damage disputes, proposal**

1. The operator claims within a fixed time after return, with an amount, a reason, and photos from before and after.
2. The renter is told, and accepts or contests within a fixed time. Silence is not consent: an admin decides.
3. An admin decides with a written reason. Never more than the claim or the deposit held.
4. The undisputed rest is released at once.
5. The renter can object once. A different admin decides.
6. Damage above the deposit is not collected automatically.

## 8. Regulatory questions

### What the text says

Master Direction of 15 September 2025, updated 11 November 2026.

| Paragraph | Content |
|---|---|
| 4(i) | A payment aggregator collects customers' payments for merchants and then settles the money to them |
| 4(e), 4(f) | A marketplace connects buyers and sellers. "Merchant" includes a marketplace |
| 5, 6 | Non-banks need authorisation, must be a company, and need ₹15 crore net worth, later ₹25 crore |
| 8 | The aggregator needs a dispute process with refund times. Contracts must settle refunds, failed transactions and complaints |
| 9 | Fraud prevention, security standards for merchants, yearly audit |
| 10(a), 10(b) | An aggregator collects only for merchants under contract, and may not run a marketplace |
| 10(c) | Charges other than the price must be shown separately before payment |
| 13 | The aggregator checks its merchants (KYC). A marketplace may not accept payments for sellers who are not on its platform |
| 13(g) | A merchant's money goes only to that merchant's bank account |
| 16, Table 1 | Customers' money is held in an escrow account. Third parties may be paid only at the direction of a merchant with more than ₹40 lakh turnover (or ₹5 lakh export), and only if the third party deals with the payer |
| 18(h) | Refunds go through escrow, unless the merchant handles them itself and the payer was told |

No rule was found about deposits, or about how long a marketplace may delay a provider's money. Settlement times depend on the contract.

### Could SeatGo count as an aggregator?

- **Points towards it:** in model C, SeatGo receives customers' money and passes it on. Becoming an aggregator is not realistic: ₹15 crore, authorisation, and 10(b) forbids running a marketplace alongside.
- **Points away:** a marketplace can be a merchant of an authorised aggregator. In model B, the aggregator holds and distributes the money.
- **Not answerable here:** whether model C is allowed for a merchant that receives settlement and then pays its sellers.

### Questions for Razorpay

1. Will you accept SeatGo as a marketplace for passenger rides, goods, roadside assistance and vehicle rental? Which category code?
2. We may be under ₹40 lakh. Which flow do you approve in writing?
3. May individual drivers without GST registration be linked accounts? Which documents and waiting times?
4. May refundable deposits be collected? How long may they be held, and how are they shown at settlement?
5. How long may `on_hold` last?
6. What happens if a linked account has too little balance for a reversal?
7. How are double transfers prevented, and how long are refund keys remembered?
8. Who bears fees on refunded payments? Who pays chargebacks?
9. May RazorpayX be funded from marketplace collections?
10. Which security questionnaire (PCI) applies with Standard Checkout?

### Questions for a lawyer

1. Do models B and C make SeatGo a payment aggregator?
2. In model C, is SeatGo holding providers' money in trust, and which safeguards are needed?
3. May SeatGo hold deposits, for how long, and may it deduct from them after its own decision?
4. Which contract is needed so that providers authorise SeatGo to collect, refund, hold and offset?
5. Which consumer rules apply to cancellation fees, refund times and complaints?
6. Which transport and rental licences affect who may be the seller?
7. How long must payment records be kept, and where may they be stored?

### Questions for a tax adviser

1. Who charges GST on each service, and on SeatGo's commission and cancellation fees?
2. Must SeatGo deduct or collect tax on provider earnings?
3. How are kept deposits and damage payments taxed?

## 9. Responsibilities

As the sources suggest, to be confirmed in contracts:

| Task | Razorpay | SeatGo | Provider |
|---|---|---|---|
| Card data, authentication | Yes | Never touches it | - |
| Holding customers' money | Yes, in escrow | Not in A, B, D | Cash only |
| KYC of SeatGo | Yes | Supplies documents | - |
| KYC of providers | To be confirmed for Route | Checks licence and vehicle, as today | Supplies documents |
| Only registered sellers are paid | Checks SeatGo | Ensures it | - |
| Refund decision | - | Yes | Gives information |
| Refund execution | Yes | Starts and tracks it | Returns cash itself |
| Chargebacks | Handles with the bank | Supplies evidence | Supplies evidence |
| Complaints | About payments | First contact | Answers |
| Fraud | Monitors transactions | Limits, audit, alerts | - |
| Ledger and records | Own records | Yes, reconciled daily | Own books |

## 10. Financial risks

| Risk | Likelihood | Damage | Measure |
|---|---|---|---|
| SeatGo holds money without permission | High in C | Very high | Not built before written advice |
| Route is refused | High if turnover is low | High | Cash launch, payment code independent of Route |
| Refund after the provider was paid | Medium | Medium | Waiting time, hold, right to offset |
| Balance too low for refunds | Medium | High | Reserve, alert, queue |
| Chargeback after settlement | Medium | Medium | Evidence kept, clause in contract |
| Refund sent twice | Low | High | Six layers in section 3 |
| Payout sent twice | Low | High | One key, unique ledger entries, never resend open ones |
| Webhook switched off unnoticed | Medium | Medium | Sweep, alert, daily reconciliation |
| Admin account misused | Medium | High | Password for each money action, second person, limits. Remove the PIN sign-in |
| Provider and customer invent bookings | Medium | Medium | Waiting time, limits, review of patterns |
| Provider denies receiving cash, or claims it wrongly | High | Low | Both sides are told, complaint |
| Deposit cannot be refunded after 6 months | Low | Medium | Limit on rental length |
| Commission on cash is never paid | High | Medium | Open: invoice or offset |

## 11. Gates

| Gate | Allows |
|---|---|
| 1. Owner approves the architecture | Payments, refunds and cash records, **test mode only** |
| 2. Test keys and a test address | Real sandbox tests |
| 3. Written answers from Razorpay and a lawyer, contracts, terms | Live online payments |
| 4. Route approved, or another model confirmed in writing | Settlement and payout code |
| 5. Deposit answers, and the Rental backend | Live deposits |

## 12. Decisions still needed

**From the owner:** models A and B as the direction, current turnover and company form, commission, waiting time before release, cancellation rules for Rental, times for damage claims, who may approve refunds.

**From outside:** section 8.

## 13. Sources

Read on 30 December 2026:

- RBI, full text: https://rbi.org.in/Scripts/BS_ViewMasDirections.aspx?Id=12896
- Checkout: https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps
- Refund idempotency: https://razorpay.com/docs/api/refunds/normal-refunds-idempotent
- Refunds: https://razorpay.com/docs/payments/refunds/
- Capture: https://razorpay.com/docs/payments/payments/capture-settings
- Webhooks: https://razorpay.com/docs/webhooks/validate-test and https://razorpay.com/docs/webhooks/best-practices
- Route: https://razorpay.com/docs/payments/route/ and https://razorpay.com/docs/payments/route/faqs
- Route settlement and reversal: https://razorpay.com/docs/payments/route/schedule-settlement?preferred-country=IN and https://razorpay.com/docs/payments/route/reversal
- Payouts: https://razorpay.com/docs/api/x/payout-idempotency/make-request and https://razorpay.com/docs/x/payouts/states-life-cycle/

Not read: Razorpay's contracts and price list, the RBI's KYC directions, tax law.
