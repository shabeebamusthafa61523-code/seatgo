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
  /** Images stored as data URLs until uploads exist. */
  photos: string[]
}

export type VehicleInput = Omit<DriverVehicle, 'id'> & { id?: string }

export interface DrivingLicence {
  number: string
  vehicleClass: string
  /** YYYY-MM-DD */
  expiresOn: string
}

export interface DriverProfile {
  id: string
  name: string
  phone: string
  photoUrl?: string
  licence: DrivingLicence | null
  rating: number
  ratingCount: number
}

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

/** A ride as stored. */
export interface DriverRideRecord extends PostRideInput {
  id: string
  /** Copied when the ride is posted, so later vehicle edits do not rewrite history. */
  vehicle: Pick<DriverVehicle, 'model' | 'registration' | 'colour'>
  distanceKm: number
  durationMin: number
  status: DriverRideStatus
  createdAt: number
}

/** A ride with totals worked out from its booking requests. */
export interface DriverRide extends DriverRideRecord {
  bookedSeats: number
  availableSeats: number
  pendingRequests: number
  /** Accepted seats × fare. */
  earnings: number
}

/** `closed` means the ride started or was cancelled before the request was settled. */
export type RequestStatus = 'pending' | 'accepted' | 'rejected' | 'closed'

export interface RidePassenger {
  id: string
  name: string
  phone: string
  photoUrl?: string
  rating: number
  trips: number
}

export interface BookingRequestRecord {
  id: string
  rideId: string
  passenger: RidePassenger
  pickup: string
  dropoff: string
  seats: number
  requestedAt: number
  status: RequestStatus
}

export interface BookingRequest extends BookingRequestRecord {
  ride: DriverRide
}
