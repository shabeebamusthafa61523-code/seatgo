import type { ClientSession, QueryFilter } from 'mongoose'
import { measureRoute, type PlaceId } from '../data/places.js'
import { BookingModel, type BookingStatus } from '../models/Booking.js'
import { DriverProfileModel } from '../models/DriverProfile.js'
import { toPlacePoint } from '../models/geo.js'
import { PassengerProfileModel } from '../models/PassengerProfile.js'
import { RideModel, type Ride, type RideDocument } from '../models/Ride.js'
import { UserModel } from '../models/User.js'
import type { VehicleDocument } from '../models/Vehicle.js'
import { AppError } from '../utils/AppError.js'
import { addDays, formatDateTime, fromIst } from '../utils/time.js'
import { inTransaction } from '../utils/transaction.js'
import type { SearchRidesQuery } from '../validators/booking.validators.js'
import type { PublishRideInput } from '../validators/driver.validators.js'
import { recordAudit } from './audit.service.js'
import { pushNotifications, saveNotifications } from './notification.service.js'
import { describeRoute, toDriverRides, toPassengerRides } from './ride.views.js'
import { findVehicle } from './vehicle.service.js'

const MIN_NOTICE_MS = 15 * 60_000
const START_WINDOW_MS = 60 * 60_000
const EARTH_RADIUS_KM = 6378.1
const SEARCH_LIMIT = 50
const NEARBY_LIMIT = 4
const OWN_RIDES_LIMIT = 200

function toRideFields({ from, to, stops, date, departure, vehicleId: _, ...details }: PublishRideInput) {
  const departureAt = fromIst(date, departure)
  const { distanceKm, durationMin } = measureRoute([from, ...stops, to])
  return {
    ...details,
    origin: toPlacePoint(from),
    destination: toPlacePoint(to),
    stops: stops.map(toPlacePoint),
    departureAt,
    arrivalAt: new Date(departureAt.getTime() + durationMin * 60_000),
    distanceKm,
    durationMin,
  }
}

const toSnapshot = (vehicle: VehicleDocument) => ({
  model: vehicle.vehicleModel,
  type: vehicle.vehicleType,
  registration: vehicle.registration,
  colour: vehicle.colour,
  seats: vehicle.capacity,
})

function assertNotice(departureAt: Date): void {
  if (departureAt.getTime() < Date.now() + MIN_NOTICE_MS) {
    throw new AppError(400, 'Leave at least 15 minutes from now')
  }
}

function assertApproved(vehicle: VehicleDocument): void {
  if (!vehicle.isApproved) {
    throw new AppError(403, 'This vehicle’s registration document has not been approved yet')
  }
}

function assertCapacity(vehicle: VehicleDocument, totalSeats: number): void {
  if (totalSeats > vehicle.capacity) {
    throw new AppError(400, `This vehicle has ${vehicle.capacity} passenger seats`)
  }
}

/**
 * Claims the driver's schedule for the rest of the transaction. Two changes at the same moment
 * then conflict, so the second one is retried and sees the first in the overlap check.
 */
async function lockSchedule(driver: string, session: ClientSession): Promise<void> {
  const profile = await DriverProfileModel.findOneAndUpdate(
    { user: driver, verificationStatus: 'verified' },
    { $inc: { scheduleRevision: 1 } },
    { session },
  )
  if (!profile) throw new AppError(403, 'Your account must be verified before you publish rides')
}

async function assertNoOverlap(
  driver: string,
  { departureAt, arrivalAt }: Pick<Ride, 'departureAt' | 'arrivalAt'>,
  session: ClientSession,
  ownId?: string,
): Promise<void> {
  const clash = await RideModel.findOne({
    _id: { $ne: ownId },
    driver,
    status: { $in: ['scheduled', 'active'] },
    departureAt: { $lt: arrivalAt },
    arrivalAt: { $gt: departureAt },
  }).session(session)
  if (clash) {
    throw new AppError(
      409,
      `This overlaps your ride on ${formatDateTime(clash.departureAt)}. Choose another time.`,
    )
  }
}

export async function publishRide(driver: string, input: PublishRideInput) {
  const fields = toRideFields(input)
  assertNotice(fields.departureAt)

  const ride = await inTransaction(async (session) => {
    // Checked first, so the reason a driver sees is the vehicle's when both are missing.
    const vehicle = await findVehicle(driver, input.vehicleId, session)
    assertApproved(vehicle)
    assertCapacity(vehicle, input.totalSeats)
    await lockSchedule(driver, session)
    await assertNoOverlap(driver, fields, session)

    const [created] = await RideModel.create(
      [{ ...fields, driver, vehicle: vehicle._id, vehicleSnapshot: toSnapshot(vehicle) }],
      { session },
    )
    return created!
  })
  return toDriverRide(ride)
}

async function refuseChange(driver: string, id: string, session: ClientSession): Promise<never> {
  const exists = await RideModel.exists({ _id: id, driver }).session(session)
  throw exists
    ? new AppError(409, 'This ride has already changed. Refresh and try again.')
    : new AppError(404, 'We could not find this ride.')
}

const placesOf = ({ origin, stops, destination }: Pick<Ride, 'origin' | 'stops' | 'destination'>) =>
  [origin, ...stops, destination].map(({ place }) => place).join()

/**
 * Edits a ride that has not started. Once someone has asked for a seat, only the seat counts and
 * the instructions can change: passengers agreed to the rest.
 */
export async function updateRide(driver: string, id: string, input: PublishRideInput) {
  const fields = toRideFields(input)

  const { ride, notifications } = await inTransaction(async (session) => {
    await lockSchedule(driver, session)
    // Also makes a booking at the same moment conflict with this change.
    const current = await RideModel.findOneAndUpdate(
      { _id: id, driver, status: 'scheduled' },
      { $inc: { revision: 1 } },
      { session, returnDocument: 'after' },
    )
    if (!current) return refuseChange(driver, id, session)

    const isNewVehicle = !current.vehicle.equals(input.vehicleId)
    const isNewTime = current.departureAt.getTime() !== fields.departureAt.getTime()
    const isNewOffer =
      isNewVehicle ||
      isNewTime ||
      placesOf(current) !== placesOf(fields) ||
      current.farePerSeat !== fields.farePerSeat ||
      current.luggage !== fields.luggage
    const bookings = await BookingModel.find({
      ride: id,
      status: { $in: ['requested', 'confirmed'] },
    }).session(session)
    if (isNewOffer && bookings.length > 0) {
      throw new AppError(
        409,
        'Passengers have already asked for seats. You can now change only the seats and instructions.',
      )
    }
    if (fields.offeredSeats < current.bookedSeats) {
      throw new AppError(409, `${current.bookedSeats} seats are already booked on this ride.`)
    }
    if (isNewTime) assertNotice(fields.departureAt)

    const vehicle = await findVehicle(driver, input.vehicleId, session)
    assertCapacity(vehicle, input.totalSeats)
    if (isNewVehicle) {
      assertApproved(vehicle)
      current.set({ vehicle: vehicle._id, vehicleSnapshot: toSnapshot(vehicle) })
    }
    await assertNoOverlap(driver, fields, session, id)

    const hasNews = fields.instructions !== '' && fields.instructions !== current.instructions
    current.set(fields)
    await current.save({ session })
    const saved = await saveNotifications(
      bookings
        .filter(({ status }) => hasNews && status === 'confirmed')
        .map((booking) => ({
          user: booking.passenger,
          title: 'New instructions from your driver',
          body: fields.instructions,
          link: `/bookings/${booking.code}`,
        })),
      session,
    )
    return { ride: current, notifications: saved }
  })

  pushNotifications(notifications)
  return toDriverRide(ride)
}

async function toDriverRide(ride: RideDocument) {
  const [view] = await toDriverRides([ride])
  return view
}

export async function listOwnRides(driver: string) {
  const rides = await RideModel.find({ driver }).sort({ departureAt: -1 }).limit(OWN_RIDES_LIMIT)
  return toDriverRides(rides)
}

export async function getOwnRide(driver: string, id: string) {
  const ride = await RideModel.findOne({ _id: id, driver })
  if (!ride) throw new AppError(404, 'We could not find this ride.')
  return toDriverRide(ride)
}

/** Rides that can still be booked, leaving out drivers who are suspended or no longer verified. */
async function findOpenRides(filter: QueryFilter<Ride>, seats: number, limit: number) {
  const rides = await RideModel.find({
    ...filter,
    status: 'scheduled',
    $expr: { $gte: [{ $subtract: ['$offeredSeats', '$bookedSeats'] }, seats] },
  })
    .sort({ departureAt: 1 })
    .limit(limit)

  const drivers = await findAvailableDrivers(rides.map(({ driver }) => driver.toString()))
  return toPassengerRides(rides.filter(({ driver }) => drivers.has(driver.toString())))
}

async function findAvailableDrivers(ids: string[], session: ClientSession | null = null) {
  const active = await UserModel.find({ _id: { $in: ids }, status: 'active' })
    .select('_id')
    .session(session)
  const verified = await DriverProfileModel.find({
    user: { $in: active.map(({ _id }) => _id) },
    verificationStatus: 'verified',
  })
    .select('user')
    .session(session)
  return new Set(verified.map(({ user }) => user.toString()))
}

export async function isDriverAvailable(driver: string, session: ClientSession) {
  return (await findAvailableDrivers([driver], session)).has(driver)
}

export function searchRides(query: SearchRidesQuery) {
  const { from, to, lat, lng, radiusKm, date, passengers, maxFare, vehicleType } = query
  const dayStart = fromIst(date, 0)
  const origin: QueryFilter<Ride> = from
    ? { 'origin.place': from }
    : {
        'origin.location': {
          $geoWithin: { $centerSphere: [[lng!, lat!], radiusKm / EARTH_RADIUS_KM] },
        },
      }

  return findOpenRides(
    {
      ...origin,
      'destination.place': to,
      departureAt: {
        $gt: new Date(Math.max(dayStart.getTime(), Date.now())),
        $lt: addDays(dayStart, 1),
      },
      ...(maxFare !== undefined && { farePerSeat: { $lte: maxFare } }),
      ...(vehicleType && { 'vehicleSnapshot.type': vehicleType }),
    },
    passengers,
    SEARCH_LIMIT,
  )
}

/** The next taxis to leave a place, whatever their destination. */
export function listNearbyRides(from: PlaceId) {
  const now = new Date()
  return findOpenRides(
    { 'origin.place': from, departureAt: { $gt: now, $lt: addDays(now, 2) } },
    1,
    NEARBY_LIMIT,
  )
}

export async function getRide(id: string) {
  const ride = await RideModel.findOne({ _id: id, status: 'scheduled' })
  if (!ride) throw new AppError(404, 'This ride is no longer listed.')
  const [view] = await toPassengerRides([ride])
  return view
}

export const RIDE_ACTIONS = ['start', 'complete', 'cancel'] as const
export type RideAction = (typeof RIDE_ACTIONS)[number]

const TRANSITIONS = {
  start: { from: 'scheduled', to: 'active', closes: ['requested'] },
  complete: { from: 'active', to: 'completed', closes: [] },
  cancel: { from: 'scheduled', to: 'cancelled', closes: ['requested', 'confirmed'] },
} as const satisfies Record<RideAction, { from: string; to: string; closes: BookingStatus[] }>

export async function changeRide(driver: string, id: string, action: RideAction) {
  const { from, to, closes } = TRANSITIONS[action]

  const { ride, notifications } = await inTransaction(async (session) => {
    const current = await RideModel.findOneAndUpdate(
      { _id: id, driver, status: from },
      {
        $set: { status: to, ...(action === 'cancel' && { bookedSeats: 0 }) },
        $inc: { revision: 1 },
      },
      { session, returnDocument: 'after' },
    ).catch((error: { code?: number }) => {
      // The one_active_ride index allows a single active ride per driver.
      if (error.code === 11000) {
        throw new AppError(409, 'Complete your active ride before starting another.')
      }
      throw error
    })
    if (!current) return refuseChange(driver, id, session)
    if (action === 'start' && Date.now() < current.departureAt.getTime() - START_WINDOW_MS) {
      throw new AppError(409, 'You can start a ride from one hour before departure.')
    }

    const statuses: BookingStatus[] = action === 'complete' ? ['confirmed'] : [...closes]
    const bookings = await BookingModel.find({ ride: id, status: { $in: statuses } }).session(
      session,
    )
    const passengers = bookings.map(({ passenger }) => passenger)
    await BookingModel.updateMany(
      { _id: { $in: bookings.map(({ _id }) => _id) } },
      action === 'complete' ? { status: 'completed' } : { status: 'cancelled', cancelledBy: 'driver' },
      { session },
    )
    if (action === 'complete') {
      const trip = { $inc: { tripsCompleted: 1 } }
      await DriverProfileModel.updateOne({ user: driver }, trip, { session })
      await PassengerProfileModel.updateMany({ user: { $in: passengers } }, trip, { session })
    }

    const travelling =
      action === 'start'
        ? await BookingModel.find({ ride: id, status: 'confirmed' }).session(session)
        : []
    const saved = await saveNotifications(
      [
        ...bookings.map((booking) => ({
          user: booking.passenger,
          title: action === 'complete' ? 'Ride completed' : 'Booking cancelled',
          body:
            action === 'complete'
              ? `${describeRoute(current)}. You have arrived.`
              : `${describeRoute(current)}, ${formatDateTime(current.departureAt)}. You have nothing to pay.`,
          link: `/bookings/${booking.code}`,
        })),
        ...travelling.map((booking) => ({
          user: booking.passenger,
          title: 'Your ride has started',
          body: `${describeRoute(current)}. Your driver is on the way.`,
          link: `/bookings/${booking.code}`,
        })),
      ],
      session,
    )
    return { ride: current, notifications: saved }
  })

  pushNotifications(notifications)
  return toDriverRide(ride)
}

/** For problems the driver cannot or will not settle. Also ends a ride that is stuck on the road. */
export async function cancelRideAsAdmin(adminId: string, id: string, reason: string) {
  const notifications = await inTransaction(async (session) => {
    const ride = await RideModel.findOneAndUpdate(
      { _id: id, status: { $in: ['scheduled', 'active'] } },
      { $set: { status: 'cancelled', bookedSeats: 0 }, $inc: { revision: 1 } },
      { session, returnDocument: 'after' },
    )
    if (!ride) {
      const exists = await RideModel.exists({ _id: id }).session(session)
      throw exists
        ? new AppError(409, 'This ride is already finished.')
        : new AppError(404, 'We could not find this ride.')
    }

    const bookings = await BookingModel.find({
      ride: id,
      status: { $in: ['requested', 'confirmed'] },
    }).session(session)
    await BookingModel.updateMany(
      { _id: { $in: bookings.map(({ _id }) => _id) } },
      { status: 'cancelled', cancelledBy: 'admin' },
      { session },
    )
    const what = `${describeRoute(ride)}, ${formatDateTime(ride.departureAt)}`
    await recordAudit({ admin: adminId, action: 'ride.cancelled', target: id, summary: what, reason }, session)
    return saveNotifications(
      [
        {
          user: ride.driver,
          title: 'SeatGo cancelled your ride',
          body: `${what}. ${reason}`,
          link: `/driver/rides/${id}`,
        },
        ...bookings.map((booking) => ({
          user: booking.passenger,
          title: 'Booking cancelled',
          body: `SeatGo cancelled this ride. ${what}. You have nothing to pay.`,
          link: `/bookings/${booking.code}`,
        })),
      ],
      session,
    )
  })
  pushNotifications(notifications)
}
