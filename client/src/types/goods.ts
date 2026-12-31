import type { DriverDocumentRecord, DrivingLicence, VerificationStatus } from '@/types/driver'
import type { PlaceId } from '@/types/ride'

export type District =
  | 'alappuzha'
  | 'ernakulam'
  | 'idukki'
  | 'kannur'
  | 'kasaragod'
  | 'kollam'
  | 'kottayam'
  | 'kozhikode'
  | 'malappuram'
  | 'palakkad'
  | 'pathanamthitta'
  | 'thiruvananthapuram'
  | 'thrissur'
  | 'wayanad'

/** Where a provider picks goods up. */
export interface OperatingAreas {
  operatingPlaces: PlaceId[]
  operatingDistricts: District[]
}

export interface GoodsProvider extends OperatingAreas {
  id: string
  name: string
  phone: string
  licence: DrivingLicence | null
  isAvailable: boolean
  verificationStatus: VerificationStatus
  verificationNote?: string
  isSuspended: boolean
  suspensionReason?: string
  jobsCompleted: number
}

/** Kept in the database, so admins can add more. */
export interface GoodsVehicleCategory {
  key: string
  name: string
  description: string
  maxLoadKg?: number
}

export interface GoodsVehiclePhoto {
  id: string
  url?: string
}

export interface GoodsVehicle {
  id: string
  category: string
  model: string
  registration: string
  maxLoadKg: number
  photos: GoodsVehiclePhoto[]
  status: 'pending' | 'approved' | 'rejected'
  rejectionReason?: string
  /** YYYY-MM-DD, from the approved insurance document. */
  insuredUntil?: string
}

export interface GoodsVehicleInput {
  id?: string
  category: string
  model: string
  registration: string
  maxLoadKg: number
  photoIds: string[]
}

export type GoodsDocumentKind = 'vehicle_registration' | 'insurance' | 'permit'

/** The driving licence is listed too: it counts for goods and passengers alike. */
export interface GoodsDocument extends DriverDocumentRecord {
  goodsVehicleId?: string
}

export interface GoodsDocumentInput {
  kind: GoodsDocumentKind
  vehicleId: string
  fileId: string
  expiresOn?: string
}

export type GoodsStatus =
  | 'requested'
  | 'quotation_pending'
  | 'quotation_received'
  | 'confirmed'
  | 'driver_assigned'
  | 'driver_arrived'
  | 'goods_picked_up'
  | 'in_transit'
  | 'delivered'
  | 'completed'
  | 'cancelled'

export type GoodsActor = 'customer' | 'driver' | 'admin'
export type PricingMode = 'fixed' | 'quote'

export type GoodsType =
  | 'furniture'
  | 'household_items'
  | 'electronics'
  | 'business_goods'
  | 'construction_materials'
  | 'agricultural_products'
  | 'parcels'
  | 'other'

/** One of the listed towns has a place. Anywhere else only has a name. */
export interface GoodsArea {
  place?: PlaceId
  locality: string
  district?: District
}

export interface GoodsAddress extends GoodsArea {
  address: string
  pin?: { lat: number; lng: number }
}

interface GoodsCharges {
  vehicleFare: number
  loadingCharge: number
  unloadingCharge: number
  total: number
}

/** An estimate is not a promise. Only a confirmed price is what the customer pays. */
export type GoodsPrice =
  | ({ kind: 'confirmed'; source: PricingMode; confirmedAt: number } & GoodsCharges)
  | ({ kind: 'estimated'; distanceKm: number } & GoodsCharges)
  | { kind: 'quotation_required' }

export interface GoodsQuote extends GoodsCharges {
  id: string
  vehicleId: string
  note: string
  expiresAt: number
  status: 'active' | 'withdrawn' | 'selected' | 'not_selected' | 'closed' | 'expired'
  createdAt: number
}

export type ComplaintCategory =
  | 'safety'
  | 'behaviour'
  | 'vehicle'
  | 'fare'
  | 'goods_damage'
  | 'delivery'
  | 'other'
export type ComplaintStatus = 'open' | 'in_review' | 'resolved' | 'dismissed'

export interface GoodsComplaint {
  id: string
  category: ComplaintCategory
  description: string
  status: ComplaintStatus
  resolution?: string
  createdAt: number
}

export interface GoodsBooking {
  id: string
  status: GoodsStatus
  timing: 'immediate' | 'scheduled'
  pickupAt: number
  /** Drivers can answer until then. */
  openUntil: number
  /** Nobody answered in time. */
  isExpired: boolean
  goods: {
    type: GoodsType
    description: string
    weightKg: number
    itemCount: number
    dimensions?: { lengthCm: number; widthCm: number; heightCm: number }
    /** Private files. A temporary link to each is requested separately. */
    photoIds: string[]
  }
  vehicleCategory: { key: string; name: string }
  loadingAssistance: boolean
  unloadingAssistance: boolean
  pricingMode: PricingMode
  price: GoodsPrice
  createdAt: number
  updatedAt: number
  vehicle?: { model: string; registration: string; maxLoadKg: number }
  history: { status: GoodsStatus; at: number; actor: GoodsActor }[]
  proof: { photoIds: string[]; note: string }
  deliveryConfirmation?: { method: 'photo' | 'code' | 'admin'; at: number }
  receiptConfirmedAt?: number
  cancelledBy?: GoodsActor
  cancelReason?: string
  instructions: string
  pickup: GoodsAddress
  delivery: GoodsAddress
  contact: { name: string; phone: string }
  /** Only for the customer, and only while the goods are on the way. */
  deliveryCode?: string
  /** The phone number is there only while the job is under way. */
  driver?: { id: string; name: string; photoUrl?: string; phone?: string }
  previousDrivers: {
    id: string
    name: string
    total?: number
    cancelledAt: number
    reason?: string
  }[]
}

/** A quote as the customer compares it. The number plate follows once it is chosen. */
export interface CustomerQuote extends GoodsQuote {
  driver: { name: string; photoUrl?: string; jobsCompleted: number }
  vehicle: { model: string; maxLoadKg: number; photos: GoodsVehiclePhoto[] }
}

export interface GoodsAreaInput {
  /** One of the listed towns. Anywhere else has a locality, and a district for pickups. */
  place?: PlaceId
  locality?: string
  district?: District
  pin?: { lat: number; lng: number }
}

export type GoodsTiming =
  | { type: 'immediate' }
  /** Minutes after midnight, Indian time. */
  | { type: 'scheduled'; date: string; time: number }

/** Everything the customer enters, before the price is known. */
export interface GoodsBookingDraft {
  pickup: GoodsAreaInput & { address: string }
  delivery: GoodsAreaInput & { address: string }
  timing: GoodsTiming
  goods: {
    type: GoodsType
    description: string
    weightKg: number
    itemCount: number
    dimensions?: { lengthCm: number; widthCm: number; heightCm: number }
    photoIds: string[]
  }
  vehicleCategory: string
  loadingAssistance: boolean
  unloadingAssistance: boolean
  instructions: string
  /** The account's own details are used when left out. */
  contact?: { name: string; phone: string }
}

export type GoodsEstimate = { driversAvailable: boolean } & (
  | { status: 'estimated'; estimate: { distanceKm: number } & GoodsCharges }
  | { status: 'quotation_required'; reason: string }
)

export interface GoodsPage<Item> {
  items: Item[]
  total: number
  page: number
  limit: number
}

/** A booking request as drivers see it before it is theirs (no private contact/address). */
export interface GoodsRequest {
  id: string
  status: GoodsStatus
  timing: 'immediate' | 'scheduled'
  pickupAt: number
  openUntil: number
  isExpired: boolean
  goods: GoodsBooking['goods']
  vehicleCategory: { key: string; name: string }
  loadingAssistance: boolean
  unloadingAssistance: boolean
  pricingMode: PricingMode
  price: GoodsPrice
  pickup: GoodsArea
  delivery: GoodsArea
  quote?: GoodsQuote
  createdAt: number
  updatedAt: number
}

export interface GoodsQuoteInput {
  code: string
  vehicleId: string
  vehicleFare: number
  loadingCharge: number
  unloadingCharge: number
  note: string
  validHours: number
}

/** A booking assigned to the signed-in driver. Contact/address shown while active. */
export interface GoodsJob {
  id: string
  status: GoodsStatus
  timing: 'immediate' | 'scheduled'
  pickupAt: number
  openUntil: number
  isExpired: boolean
  goods: GoodsBooking['goods']
  vehicleCategory: { key: string; name: string }
  loadingAssistance: boolean
  unloadingAssistance: boolean
  pricingMode: PricingMode
  price: GoodsPrice
  vehicle?: { model: string; registration: string; maxLoadKg: number }
  history: { status: GoodsStatus; at: number; actor: GoodsActor }[]
  proof: { photoIds: string[]; note: string }
  deliveryConfirmation?: { method: 'photo' | 'code' | 'admin'; at: number }
  receiptConfirmedAt?: number
  cancelledBy?: GoodsActor
  cancelReason?: string
  instructions?: string
  pickup: GoodsArea & { address?: string; pin?: { lat: number; lng: number } }
  delivery: GoodsArea & { address?: string; pin?: { lat: number; lng: number } }
  customer: { name: string; phone?: string }
  createdAt: number
  updatedAt: number
}
