import type {
  DocumentRequirement,
  GeoPoint,
  ItemStatus,
  PhotoRef,
  Price,
  PriceLine,
  ReviewStatus,
  ServiceComplaint,
  ServiceDocument,
  StatusEvent,
} from '@/types/service'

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
