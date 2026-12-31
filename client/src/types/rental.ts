import type {
  DocumentRequirement,
  GeoPoint,
  ItemStatus,
  PhotoRef,
  Price,
  PublicReview,
  ReviewStatus,
  ServiceComplaint,
  ServiceDocument,
  StatusEvent,
} from '@/types/service'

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
  /** Starting rate shown when no dates are chosen yet. */
  startingPrice?: { amount: number; unit: 'hour' | 'day' | 'week' }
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
  selfDriveEnabled?: boolean
  booking: {
    minNoticeHours: number
    maxDays: number
    paymentMinutes: number
    turnaroundMinutes: number
  }
  renterDocuments: DocumentRequirement[]
}
