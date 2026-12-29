import type { PlaceId } from '@/types/ride'

export type VehicleType = 'Hatchback' | 'Sedan' | 'SUV' | 'MUV' | 'Van'

export interface DriverVehicle {
  id: string
  type: VehicleType
  model: string
  registration: string
  colour: string
  /** Passenger seats, not counting the driver. */
  capacity: number
  /** Links to images. */
  photos: string[]
  /** True once SeatGo has approved the registration document for this number plate. */
  isApproved: boolean
}

export type VehicleInput = Omit<DriverVehicle, 'id' | 'isApproved'> & { id?: string }

export interface DrivingLicence {
  number: string
  vehicleClass: string
  /** YYYY-MM-DD */
  expiresOn: string
}

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected'

export interface DriverProfile {
  id: string
  name: string
  phone: string
  photoUrl?: string
  licence: DrivingLicence | null
  yearsDriving: number
  languages: string[]
  rating: number
  ratingCount: number
  trips: number
  verificationStatus: VerificationStatus
  /** Why a request was refused, or has to be made again. */
  verificationNote?: string
}

/** The parts kept on the driver profile. The name and phone number belong to the account. */
export type DriverProfileInput = Partial<
  Pick<DriverProfile, 'yearsDriving' | 'languages'> & { licence: DrivingLicence }
>

export interface Review {
  id: string
  passengerName: string
  rating: number
  comment: string
  date: string
}

export type Luggage = 'none' | 'small' | 'medium' | 'large'
export type DriverRideStatus = 'scheduled' | 'active' | 'completed' | 'cancelled'

export interface PostRideInput {
  from: PlaceId
  to: PlaceId
  stops: PlaceId[]
  date: string
  /** Minutes after midnight. */
  departure: number
  vehicleId: string
  /** Passenger seats used for this ride. */
  totalSeats: number
  /** Seats offered on SeatGo. The rest are already taken. */
  offeredSeats: number
  farePerSeat: number
  luggage: Luggage
  instructions: string
}

/** A ride with totals worked out from its bookings. */
export interface DriverRide extends PostRideInput {
  id: string
  /** Copied when the ride is posted, so later vehicle edits do not rewrite history. */
  vehicle: Pick<DriverVehicle, 'model' | 'registration' | 'colour'>
  distanceKm: number
  durationMin: number
  status: DriverRideStatus
  createdAt: number
  bookedSeats: number
  availableSeats: number
  pendingRequests: number
  /** Accepted seats × fare. */
  earnings: number
}

/** `closed` means that someone cancelled, or that the ride started before an answer. */
export type RequestStatus = 'pending' | 'accepted' | 'rejected' | 'closed'

export interface RidePassenger {
  id: string
  name: string
  phone: string
  photoUrl?: string
  rating: number
  trips: number
}

export interface BookingRequest {
  id: string
  rideId: string
  ride: DriverRide
  /** The phone number is empty until the request is accepted. */
  passenger: RidePassenger
  pickup: string
  dropoff: string
  seats: number
  requestedAt: number
  status: RequestStatus
}

export type DriverDocumentKind =
  | 'driving_licence'
  | 'vehicle_registration'
  | 'insurance'
  | 'permit'

export interface DriverDocumentRecord {
  id: string
  kind: DriverDocumentKind
  vehicleId?: string
  fileId?: string
  documentNumber?: string
  expiresOn?: string
  fileUrl: string
  status: 'pending' | 'approved' | 'rejected'
  rejectionReason?: string
  submittedAt: number
  reviewedAt?: number
}

export interface SubmitDocumentInput {
  kind: DriverDocumentKind
  vehicleId?: string
  fileId: string
  expiresOn?: string
}
