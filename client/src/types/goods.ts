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
