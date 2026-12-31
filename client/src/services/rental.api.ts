import { defineEndpoint } from '@/services/contract'
import type { Page } from '@/types/admin'
import type * as R from '@/types/rental'
import type {
  AdminComplaint,
  AuditRecord,
  ComplaintDecision,
  ComplaintInput,
  DocumentInput,
  PageRequest,
  ReportRow,
  ReviewInput,
  ServiceComplaint,
  ServiceDocument,
} from '@/types/service'

const on = defineEndpoint('rental')
type TemporaryUrl = { url: string }
type Reason = { reason: string }
type Verdict = { status: 'verified' } | { status: 'rejected'; reason: string }
type Suspension = { isSuspended: true; reason: string } | { isSuspended: false }

/** What customers do. None of this exists in the API yet. */
export const renterApi = {
  categories: on<R.RentalCategory[]>('GET', '/rentals/categories', 'Active categories'),
  search: on<Page<R.RentalListing>, Partial<R.RentalSearch>>('GET', '/rentals/search', 'Approved vehicles for a place and time, with a price'),
  vehicle: on<R.RentalVehicleDetails, { startsAt?: number; endsAt?: number }>('GET', '/rentals/vehicles/:id', 'One vehicle, priced when dates are given'),
  quote: on<R.RentalQuote, R.RentalQuoteInput>('POST', '/rentals/quote', 'Exact price and availability'),
  book: on<R.RentalBooking, R.RentalBookingInput>('POST', '/rentals/bookings', 'Book. The same requestId never books twice'),
  bookings: on<Page<R.RentalBooking>, PageRequest>('GET', '/rentals/bookings', 'Own bookings. status is upcoming, active or past'),
  booking: on<R.RentalBooking>('GET', '/rentals/bookings/:code', 'One own booking'),
  pay: on<{ checkoutUrl: string }, { paymentId: string }>('POST', '/rentals/bookings/:code/payments', 'Start a payment at the payment provider. SeatGo never sees card details'),
  cancel: on<R.RentalBooking, { reason?: string }>('POST', '/rentals/bookings/:code/cancel', 'Cancel by the rules that were agreed'),
  checkExtension: on<R.ExtensionCheck, { endsAt: number }>('POST', '/rentals/bookings/:code/extensions/check', 'Whether a later return is possible, and its price'),
  extend: on<R.RentalBooking, { endsAt: number }>('POST', '/rentals/bookings/:code/extensions', 'Ask for a later return'),
  answerCondition: on<R.RentalBooking, { isAgreed: boolean; comment?: string }>('POST', '/rentals/bookings/:code/condition/:stage/answer', 'Agree with a condition report, or object'),
  answerClaim: on<R.RentalBooking, { isAccepted: boolean; response?: string }>('POST', '/rentals/bookings/:code/claims/:id/answer', 'Accept or contest a damage claim'),
  reviewOperator: on<R.RentalBooking, ReviewInput>('POST', '/rentals/bookings/:code/review/operator', 'Rate the operator, once'),
  reviewVehicle: on<R.RentalBooking, ReviewInput>('POST', '/rentals/bookings/:code/review/vehicle', 'Rate the vehicle, once'),
  complain: on<ServiceComplaint, ComplaintInput>('POST', '/rentals/bookings/:code/complaints', 'Send a complaint. One open at a time'),
  file: on<TemporaryUrl>('GET', '/rentals/bookings/:code/files/:id', 'Temporary link to a condition or claim photo'),
  verification: on<R.RenterVerification>('GET', '/rentals/verification', 'What is needed from this customer, and what was decided'),
  saveIdentity: on<R.RenterVerification, R.RenterIdentity>('PUT', '/rentals/verification/identity', 'Save the identity details that are asked for'),
  addDocument: on<ServiceDocument, DocumentInput>('POST', '/rentals/verification/documents', 'Send a paper'),
  submitVerification: on<R.RenterVerification>('POST', '/rentals/verification/submit', 'Ask for checking'),
  documentUrl: on<TemporaryUrl>('GET', '/rentals/verification/documents/:id/download', 'Temporary link to an own paper'),
}

/** What operators do. */
export const operatorApi = {
  profile: on<R.RentalOperator>('GET', '/provider/rentals/profile', 'Own profile. 404 before registration'),
  register: on<R.RentalOperator, R.OperatorInput>('POST', '/provider/rentals/profile', 'Register as an operator'),
  updateProfile: on<R.RentalOperator, R.OperatorInput>('PUT', '/provider/rentals/profile', 'Change the profile'),
  addDocument: on<ServiceDocument, DocumentInput>('POST', '/provider/rentals/documents', 'Send a licence or business paper'),
  documentUrl: on<TemporaryUrl>('GET', '/provider/rentals/documents/:id/download', 'Temporary link to an own paper'),
  requestVerification: on<R.RentalOperator>('POST', '/provider/rentals/verification', 'Ask for checking'),
  vehicles: on<R.RentalVehicle[]>('GET', '/provider/rentals/vehicles', 'Own fleet'),
  addVehicle: on<R.RentalVehicle, R.RentalVehicleInput>('POST', '/provider/rentals/vehicles', 'Add a vehicle as a draft'),
  updateVehicle: on<R.RentalVehicle, R.RentalVehicleInput>('PUT', '/provider/rentals/vehicles/:id', 'Change a vehicle. It has to be approved again'),
  submitVehicle: on<R.RentalVehicle>('POST', '/provider/rentals/vehicles/:id/submit', 'Send a vehicle for approval'),
  pauseVehicle: on<R.RentalVehicle, { isPaused: boolean }>('PUT', '/provider/rentals/vehicles/:id/pause', 'Hide a vehicle from customers, or show it again'),
  addVehicleDocument: on<ServiceDocument, DocumentInput>('POST', '/provider/rentals/vehicles/:id/documents', 'Send registration, insurance or permit'),
  rates: on<R.RentalRates | null>('GET', '/provider/rentals/vehicles/:id/rates', 'Prices of a vehicle, or null'),
  setRates: on<R.RentalRates, R.RentalRates>('PUT', '/provider/rentals/vehicles/:id/rates', 'Set the prices. Agreed bookings keep theirs'),
  blocks: on<R.CalendarBlock[], { from: number; to: number }>('GET', '/provider/rentals/vehicles/:id/blocks', 'Bookings, holds and blocked times'),
  addBlock: on<R.CalendarBlock, R.CalendarBlockInput>('POST', '/provider/rentals/vehicles/:id/blocks', 'Block a time. 409 when it overlaps'),
  removeBlock: on<void>('DELETE', '/provider/rentals/vehicles/:id/blocks/:blockId', 'Remove an own block'),
  bookings: on<Page<R.OperatorBooking>, PageRequest>('GET', '/provider/rentals/bookings', 'Bookings. status is requests, upcoming, active or past'),
  booking: on<R.OperatorBooking>('GET', '/provider/rentals/bookings/:code', 'One booking'),
  approve: on<R.OperatorBooking, { chauffeurName: string; chauffeurPhone: string }>('POST', '/provider/rentals/bookings/:code/approve', 'Accept a request and name the chauffeur'),
  decline: on<R.OperatorBooking, Reason>('POST', '/provider/rentals/bookings/:code/decline', 'Decline. The customer gets everything back'),
  cancel: on<R.OperatorBooking, Reason>('POST', '/provider/rentals/bookings/:code/cancel', 'Cancel a confirmed booking'),
  recordCondition: on<R.OperatorBooking, R.ConditionInput>('POST', '/provider/rentals/bookings/:code/condition/:stage', 'Record the condition at pickup or return'),
  setStatus: on<R.OperatorBooking, { status: 'handed_over' | 'returned' | 'inspected' | 'no_show' }>('POST', '/provider/rentals/bookings/:code/status', 'Move the booking on'),
  claim: on<R.OperatorBooking, R.DamageClaimInput>('POST', '/provider/rentals/bookings/:code/claims', 'Report damage after the return'),
  decideExtension: on<R.OperatorBooking, { isApproved: boolean }>('POST', '/provider/rentals/bookings/:code/extensions/:id/answer', 'Approve or decline a later return'),
  file: on<TemporaryUrl>('GET', '/provider/rentals/bookings/:code/files/:id', 'Temporary link to a photo of the booking'),
  finance: on<R.OperatorFinance>('GET', '/provider/rentals/finance', 'Earnings, settlements and transactions'),
}

/** What SeatGo staff do. Every change needs an entry in the audit log. */
export const rentalAdminApi = {
  stats: on<R.RentalStats>('GET', '/admin/rentals/stats', 'Numbers for the overview'),
  operators: on<Page<R.OperatorRow>, PageRequest>('GET', '/admin/rentals/operators', 'Operators, longest wait first'),
  operator: on<R.AdminRentalOperator>('GET', '/admin/rentals/operators/:id', 'One operator with papers and fleet'),
  decideOperator: on<R.AdminRentalOperator, Verdict>('PATCH', '/admin/rentals/operators/:id/verification', 'Verify or reject'),
  suspendOperator: on<R.AdminRentalOperator, Suspension>('PATCH', '/admin/rentals/operators/:id/suspension', 'Suspend from rentals, or lift it'),
  vehicles: on<Page<R.RentalVehicleRow>, PageRequest>('GET', '/admin/rentals/vehicles', 'Vehicles. status can also be expiring'),
  vehicle: on<R.AdminRentalVehicle>('GET', '/admin/rentals/vehicles/:id', 'One vehicle with papers and prices'),
  decideVehicle: on<R.AdminRentalVehicle, { status: 'approved'; revision: number } | { status: 'rejected'; revision: number; reason: string }>('PATCH', '/admin/rentals/vehicles/:id', 'Approve or reject'),
  suspendVehicle: on<R.AdminRentalVehicle, Suspension>('PATCH', '/admin/rentals/vehicles/:id/suspension', 'Take a vehicle out, or put it back'),
  decideDocument: on<ServiceDocument, { status: 'approved' } | { status: 'rejected'; reason: string }>('PATCH', '/admin/rentals/documents/:id', 'Approve or reject a paper'),
  documentUrl: on<TemporaryUrl>('GET', '/admin/rentals/documents/:id/download', 'Temporary link to a paper. Each look is recorded'),
  renters: on<Page<R.RenterRow>, PageRequest>('GET', '/admin/rentals/renters', 'Customers who sent papers'),
  renter: on<R.AdminRenter>('GET', '/admin/rentals/renters/:id', 'One customer’s verification'),
  decideRenter: on<R.AdminRenter, Verdict>('PATCH', '/admin/rentals/renters/:id', 'Verify or reject a customer'),
  bookings: on<Page<R.RentalBookingRow>, PageRequest>('GET', '/admin/rentals/bookings', 'All bookings. Search by code, customer or operator'),
  booking: on<R.OperatorBooking>('GET', '/admin/rentals/bookings/:code', 'One booking with everything about it'),
  cancelBooking: on<R.OperatorBooking, Reason>('POST', '/admin/rentals/bookings/:code/cancel', 'Cancel with a full refund'),
  file: on<TemporaryUrl>('GET', '/admin/rentals/bookings/:code/files/:id', 'Temporary link to evidence. Each look is recorded'),
  claims: on<Page<R.ClaimRow>, PageRequest>('GET', '/admin/rentals/claims', 'Damage claims, oldest first'),
  decideClaim: on<R.OperatorBooking, { amount: number; reason: string }>('PATCH', '/admin/rentals/claims/:id', 'Decide how much of the deposit is kept'),
  payments: on<Page<R.AdminPayment>, PageRequest>('GET', '/admin/rentals/payments', 'Payments and deposits'),
  refunds: on<Page<R.RentalRefund>, PageRequest>('GET', '/admin/rentals/refunds', 'Refund requests and their state'),
  decideRefund: on<R.RentalRefund, { status: 'approved' } | { status: 'rejected'; reason: string }>('PATCH', '/admin/rentals/refunds/:id', 'Approve or reject a refund'),
  complaints: on<Page<AdminComplaint>, PageRequest>('GET', '/admin/rentals/complaints', 'Complaints, oldest first'),
  updateComplaint: on<AdminComplaint, ComplaintDecision>('PATCH', '/admin/rentals/complaints/:id', 'Take on, resolve or dismiss'),
  categories: on<R.AdminRentalCategory[]>('GET', '/admin/rentals/categories', 'Every category, also the hidden ones'),
  addCategory: on<R.AdminRentalCategory, R.AdminRentalCategory>('POST', '/admin/rentals/categories', 'Add a category'),
  updateCategory: on<R.AdminRentalCategory, Omit<R.AdminRentalCategory, 'key'>>('PUT', '/admin/rentals/categories/:key', 'Change a category'),
  settings: on<R.RentalSettings>('GET', '/admin/rentals/settings', 'Terms, cancellation, commission and booking rules'),
  updateSettings: on<R.RentalSettings, R.RentalSettings>('PUT', '/admin/rentals/settings', 'Change the rules. Agreed bookings keep theirs'),
  audit: on<Page<AuditRecord>, PageRequest>('GET', '/admin/rentals/audit', 'What admins did'),
  report: on<ReportRow[], { from: string; to: string }>('GET', '/admin/rentals/reports/summary', 'Totals for a period'),
}
