import type { AuthUser } from '@/types/auth'
import type {
  DriverProfile,
  DriverRide,
  DriverRideStatus,
  DriverVehicle,
  VerificationStatus,
} from '@/types/driver'
import type { PlaceId } from '@/types/ride'

export interface Page<Item> {
  items: Item[]
  total: number
  page: number
  limit: number
}

export interface PageQuery {
  page: number
  search?: string
  status?: string
}

export interface AdminStats {
  users: { passengers: number; drivers: number; suspended: number }
  verifications: { pending: number; verified: number }
  rides: Record<'total' | DriverRideStatus, number>
  bookings: Record<'total' | 'requested' | 'confirmed' | 'completed' | 'cancelled', number>
}

export type UserStatus = 'active' | 'suspended'

export interface AdminUserRow {
  id: string
  name: string
  /** Only the last digits. */
  phone: string
  roles: AuthUser['roles']
  status: UserStatus
  createdAt: number
}

export interface AdminUser extends AuthUser {
  status: UserStatus
  createdAt: number
  /** Drivers only. */
  verificationStatus?: VerificationStatus
  /** Bookings made as a passenger. */
  bookings: number
  /** Rides published as a driver. */
  rides: number
}

export interface DriverDocument {
  id: string
  kind: 'driving_licence' | 'vehicle_registration' | 'insurance' | 'permit'
  vehicleId?: string
  documentNumber?: string
  expiresOn?: string
  fileUrl: string
  status: 'pending' | 'approved' | 'rejected'
  rejectionReason?: string
  submittedAt: number
  reviewedAt?: number
}

export interface AdminDriver extends DriverProfile {
  vehicles: DriverVehicle[]
  /** Newest first, including the ones that were already reviewed. */
  documents: DriverDocument[]
}

interface Person {
  id: string
  name: string
}

export type AdminBookingStatus = 'requested' | 'confirmed' | 'rejected' | 'completed' | 'cancelled'

export interface AdminBooking {
  id: string
  passenger: Person
  driver: Person
  ride?: {
    id: string
    from: PlaceId
    to: PlaceId
    date: string
    departure: number
    status: DriverRideStatus
  }
  seats: number
  pickup: string
  dropoff: string
  totalFare: number
  status: AdminBookingStatus
  cancelledBy?: 'passenger' | 'driver' | 'admin'
  createdAt: number
  updatedAt: number
}

export interface AdminRide extends DriverRide {
  driver: Person
}

export interface AdminRideDetails extends AdminRide {
  bookings: AdminBooking[]
}

export interface AuditEntry {
  id: string
  adminName: string
  action:
    | 'driver.verified'
    | 'driver.rejected'
    | 'document.approved'
    | 'document.rejected'
    | 'document.accessed'
    | 'document.deleted'
    | 'user.suspended'
    | 'user.reactivated'
    | 'ride.cancelled'
    | 'platform_settings.updated'
  targetId: string
  summary: string
  reason?: string
  createdAt: number
}

export interface PlatformSettings {
  services: {
    rides: boolean
    goods: boolean
    rental: boolean
    assistance: boolean
  }
  maintenance: {
    enabled: boolean
    message: string
  }
  support: {
    phone: string
    email: string
    whatsapp: string
    emergencyPhone: string
  }
  termsVersion: string
  updatedAt: number
}

export type PlatformSettingsPatch = {
  services?: Partial<PlatformSettings['services']>
  maintenance?: Partial<PlatformSettings['maintenance']>
  support?: Partial<PlatformSettings['support']>
  termsVersion?: string
}
