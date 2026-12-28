import type { ClientSession, QueryFilter } from 'mongoose'
import { measureRoute, type PlaceId } from '../data/places.js'
import { BookingModel, type BookingStatus } from '../models/Booking.js'
import { DriverProfileModel } from '../models/DriverProfile.js'
import { toPlacePoint } from '../models/geo.js'
import { PassengerProfileModel } from '../models/PassengerProfile.js'
import { RideModel, type Ride, type RideDocument } from '../models/Ride.js'
import { UserModel } from '../models/User.js'
import { AppError } from '../utils/AppError.js'
import { addDays, formatDateTime, fromIst } from '../utils/time.js'
import { inTransaction } from '../utils/transaction.js'
import type { SearchRidesQuery } from '../validators/booking.validators.js'
import type { PublishRideInput } from '../validators/driver.validators.js'
import { pushNotifications, saveNotifications } from './notification.service.js'
import { describeRoute, toDriverRides, toPassengerRides } from './ride.views.js'
import { findVehicle } from './vehicle.service.js'

const MIN_NOTICE_MS = 15 * 60_000
const START_WINDOW_MS = 60 * 60_000
const EARTH_RADIUS_KM = 6378.1
const SEARCH_LIMIT = 50
const NEARBY_LIMIT = 4
const OWN_RIDES_LIMIT = 200

export async function publishRide(driver: string, input: PublishRideInput) {
  const { from, to, stops, date, departure, vehicleId, totalSeats, ...details } = input
  const vehicle = await findVehicle(driver, vehicleId)
  if (!vehicle.isApproved) {
    throw new AppError(403, 'This vehicle’s registration document has not been approved yet')
  }
  if (totalSeats > vehicle.capacity) {
    throw new AppError(400, `This vehicle has ${vehicle.capacity} passenger seats`)
  }

  const departureAt = fromIst(date, departure)
  if (departureAt.getTime() < Date.now() + MIN_NOTICE_MS) {
    throw new AppError(400, 'Leave at least 15 minutes from now')
  }
  const { distanceKm, durationMin } = measureRoute([from, ...stops, to])
  const arrivalAt = new Date(departureAt.getTime() + durationMin * 60_000)

  const ride = await inTransaction(async (session) => {
    // Writing to the profile makes two publishes at the same moment conflict, so the second one
    // is retried and sees the first in the overlap check.
    const profile = await DriverProfileModel.findOneAndUpdate(
      { user: driver, verificationStatus: 'verified' },
      { $inc: { scheduleRevision: 1 } },
      { session },
    )
    if (!profile) throw new AppError(403, 'Your account must be verified before you publish rides')

    const clash = await RideModel.findOne({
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

    const [created] = await RideModel.create(
      [
        {
          ...details,
          driver,
          vehicle: vehicle._id,
          vehicleSnapshot: {
            model: vehicle.vehicleModel,
            type: vehicle.vehicleType,
            registration: vehicle.registration,
            colour: vehicle.colour,
            seats: vehicle.capacity,
          },
          origin: toPlacePoint(from),
          destination: toPlacePoint(to),
          stops: stops.map(toPlacePoint),
          departureAt,
          arrivalAt,
          distanceKm,
          durationMin,
          totalSeats,
        },
      ],
      { session },
    )
    return created!
  })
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
  const { from, to, lat, lng, radiusKm, date, passengers } = query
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
    if (!current) {
      const exists = await RideModel.exists({ _id: id, driver }).session(session)
      throw exists
        ? new AppError(409, 'This ride has already changed. Refresh and try again.')
        : new AppError(404, 'We could not find this ride.')
    }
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

    const saved = await saveNotifications(
      bookings.map((booking) => ({
        user: booking.passenger,
        title: action === 'complete' ? 'Ride completed' : 'Booking cancelled',
        body:
          action === 'complete'
            ? `${describeRoute(current)}. Tell us how it went.`
            : `${describeRoute(current)}, ${formatDateTime(current.departureAt)}. You have nothing to pay.`,
        link: `/bookings/${booking.code}`,
      })),
      session,
    )
    return { ride: current, notifications: saved }
  })

  pushNotifications(notifications)
  return toDriverRide(ride)
}
