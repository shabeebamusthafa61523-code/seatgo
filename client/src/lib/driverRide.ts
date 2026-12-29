import { getRouteSummary } from '@/data/routes'
import { addDays, toTimestamp, today } from '@/lib/date'
import type {
  DriverProfile,
  DriverRide,
  DriverRideStatus,
  DriverVehicle,
  Luggage,
  PostRideInput,
  VehicleType,
} from '@/types/driver'
import type { PlaceId } from '@/types/ride'

export const MAX_STOPS = 3
export const MAX_INSTRUCTIONS = 300
const MIN_FARE = 10
const MAX_FARE = 5000
const MIN_NOTICE_MIN = 15
const START_WINDOW_MIN = 60

export const LUGGAGE_LABELS: Record<Luggage, string> = {
  none: 'No luggage',
  small: 'Small bags only',
  medium: 'One suitcase each',
  large: 'Large luggage welcome',
}

/** The usual and the largest number of passenger seats for each vehicle type. */
export const VEHICLE_SEATS: Record<VehicleType, { usual: number; max: number }> = {
  Hatchback: { usual: 4, max: 4 },
  Sedan: { usual: 4, max: 4 },
  SUV: { usual: 6, max: 7 },
  MUV: { usual: 6, max: 7 },
  Van: { usual: 11, max: 12 },
}

/** Distance and time along the whole route, stop by stop. */
export function getDriverRoute(from: PlaceId, stops: PlaceId[], to: PlaceId) {
  const points = [from, ...stops, to]
  const legs = points.slice(1).map((point, index) => getRouteSummary(points[index], point))
  return {
    distanceKm: legs.reduce((total, leg) => total + leg.distanceKm, 0),
    durationMin: legs.reduce((total, leg) => total + leg.durationMin, 0),
  }
}

/** The post-a-ride form. Seat counts and vehicle stay null until the driver changes them. */
export interface RideDraft {
  from: PlaceId | null
  to: PlaceId | null
  stops: PlaceId[]
  date: string
  /** Value of a time input, HH:MM. */
  time: string
  vehicleId: string | null
  totalSeats: number | null
  offeredSeats: number | null
  fare: string
  luggage: Luggage
  instructions: string
}

/** Turns a posted ride back into the form, for editing. */
export function toDraft(ride: DriverRide): RideDraft {
  const pad = (value: number) => String(value).padStart(2, '0')
  return {
    from: ride.from,
    to: ride.to,
    stops: ride.stops,
    date: ride.date,
    time: `${pad(Math.floor(ride.departure / 60))}:${pad(ride.departure % 60)}`,
    vehicleId: ride.vehicleId,
    totalSeats: ride.totalSeats,
    offeredSeats: ride.offeredSeats,
    fare: String(ride.farePerSeat),
    luggage: ride.luggage,
    instructions: ride.instructions,
  }
}

/** Fills in the defaults that depend on the chosen vehicle. */
export function resolveSeats(draft: RideDraft, vehicles: DriverVehicle[]) {
  const vehicle =
    vehicles.find(({ id }) => id === draft.vehicleId) ??
    vehicles.find(({ isApproved }) => isApproved) ??
    vehicles.at(0)
  const capacity = vehicle?.capacity ?? 1
  const totalSeats = Math.min(draft.totalSeats ?? capacity, capacity)
  const offeredSeats = Math.min(draft.offeredSeats ?? totalSeats, totalSeats)
  return { vehicle, totalSeats, offeredSeats }
}

export type RideErrors = Partial<Record<'from' | 'to' | 'time' | 'vehicle' | 'fare', string>>

/**
 * Checks the form and, when it is complete, returns the ride to post. When editing, pass the ride
 * as it was: a time that stays the same needs no notice.
 */
export function validateRide(
  draft: RideDraft,
  vehicles: DriverVehicle[],
  original?: DriverRide,
): { errors: RideErrors; ride: PostRideInput | null } {
  const { from, to, stops, date, time, luggage } = draft
  const { vehicle, totalSeats, offeredSeats } = resolveSeats(draft, vehicles)
  const [hours, minutes] = time.split(':').map(Number)
  const departure = hours * 60 + minutes
  const farePerSeat = Number(draft.fare)
  const errors: RideErrors = {}
  const isSameTime = original?.date === date && original.departure === departure

  if (!from) errors.from = 'Choose where you are starting from'
  if (!to) errors.to = 'Choose where you are going'
  if (!time) errors.time = 'Choose a departure time'
  else if (!isSameTime && toTimestamp(date, departure) < Date.now() + MIN_NOTICE_MIN * 60_000) {
    errors.time = `Leave at least ${MIN_NOTICE_MIN} minutes from now`
  }
  if (!vehicle) errors.vehicle = 'Add a vehicle before posting a ride'
  else if (!vehicle.isApproved && vehicle.id !== original?.vehicleId) {
    errors.vehicle = 'SeatGo has not approved this vehicle yet'
  }
  if (!draft.fare) errors.fare = 'Enter a fare per passenger'
  else if (!Number.isInteger(farePerSeat) || farePerSeat < MIN_FARE || farePerSeat > MAX_FARE) {
    errors.fare = `Enter a whole amount from ₹${MIN_FARE} to ₹${MAX_FARE.toLocaleString('en-IN')}`
  }

  if (Object.keys(errors).length || !from || !to || !vehicle) return { errors, ride: null }
  return {
    errors,
    ride: {
      from,
      to,
      stops,
      date,
      departure,
      vehicleId: vehicle.id,
      totalSeats,
      offeredSeats,
      farePerSeat,
      luggage,
      instructions: draft.instructions.trim(),
    },
  }
}

type Timed = Pick<DriverRide, 'date' | 'departure' | 'durationMin'>

export const departsAt = ({ date, departure }: Timed) => toTimestamp(date, departure)
export const arrivesAt = ({ date, departure, durationMin }: Timed) =>
  toTimestamp(date, departure + durationMin)

export function canStart(ride: Timed): boolean {
  return Date.now() >= departsAt(ride) - START_WINDOW_MIN * 60_000
}

export function isLate(ride: Timed & { status: DriverRideStatus }): boolean {
  return ride.status === 'scheduled' && Date.now() > departsAt(ride)
}

export interface VerificationStep {
  label: string
  done: boolean
}

/** What the driver has filled in. Nothing here checks that a document is genuine. */
export function getProfileSteps(
  profile: DriverProfile,
  vehicles: DriverVehicle[],
): VerificationStep[] {
  return [
    { label: 'Phone number', done: Boolean(profile.phone) },
    { label: 'Driving licence', done: profile.licence !== null && profile.licence.expiresOn >= today() },
    { label: 'Vehicle', done: vehicles.length > 0 },
    { label: 'Vehicle papers', done: vehicles.some(({ isApproved }) => isApproved) },
  ]
}

const completedSince = (rides: DriverRide[], start: string) =>
  rides.filter(({ status, date }) => status === 'completed' && date >= start)

export const sumEarnings = (rides: DriverRide[]) =>
  rides.reduce((total, ride) => total + ride.earnings, 0)

/** Completed rides from the last few days, including today. */
export function getRecentCompleted(rides: DriverRide[], days: number): DriverRide[] {
  return completedSince(rides, addDays(today(), 1 - days))
}

const REGISTRATION = /^([A-Z]{2})(\d{1,2})([A-Z]{1,3})(\d{1,4})$/

/** Turns "kl53m4182" into "KL 53 M 4182". Returns null when it is not a valid number. */
export function formatRegistration(value: string): string | null {
  const match = REGISTRATION.exec(value.toUpperCase().replace(/[\s-]/g, ''))
  return match ? match.slice(1).join(' ') : null
}
