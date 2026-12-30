import { randomInt } from 'node:crypto'
import type { ClientSession } from 'mongoose'
import { PLACES } from '../data/places.js'
import { BookingModel, type BookingDocument, type BookingStatus } from '../models/Booking.js'
import { RideModel, type RideDocument } from '../models/Ride.js'
import { AppError } from '../utils/AppError.js'
import { formatDateTime } from '../utils/time.js'
import { inTransaction } from '../utils/transaction.js'
import type { CreateBookingInput } from '../validators/booking.validators.js'
import { pushNotifications, saveNotifications } from './notification.service.js'
import { evictUserFromRide } from '../sockets/index.js'
import { getUser } from './profile.service.js'
import { isDriverAvailable } from './ride.service.js'
import { describeRoute, toBookingRequests, toPassengerBookings } from './ride.views.js'

// No I, O, 0 or 1, which are easily misread.
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const LIST_LIMIT = 200

const createCode = () =>
  `SG${Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('')}`

const seatCount = (seats: number) => `${seats} ${seats === 1 ? 'seat' : 'seats'}`

/**
 * Claims a ride for the rest of the transaction. Every booking change starts here, so two changes
 * to one ride can never both rely on the same seat count.
 */
async function lockRide(id: unknown, session: ClientSession): Promise<RideDocument> {
  const ride = await RideModel.findOneAndUpdate(
    { _id: id, status: 'scheduled' },
    { $inc: { revision: 1 } },
    { session, returnDocument: 'after' },
  )
  if (!ride) throw new AppError(409, 'This ride is no longer open for changes.')
  return ride
}

const freeSeats = (ride: RideDocument) => ride.offeredSeats - ride.bookedSeats

async function toPassengerBooking(booking: BookingDocument) {
  const [view] = await toPassengerBookings([booking])
  return view
}

export async function createBooking(passenger: string, input: CreateBookingInput) {
  const { rideId, seats, pickup, dropoff, ...expected } = input
  const { name, phone } = await getUser(passenger)

  const { booking, notifications } = await inTransaction(async (session) => {
    const ride = await lockRide(rideId, session)
    if (ride.driver.equals(passenger)) throw new AppError(403, 'You cannot book your own ride.')
    if (ride.departureAt.getTime() <= Date.now()) {
      throw new AppError(409, 'This taxi has already left. Please choose another ride.')
    }
    if (!(await isDriverAvailable(ride.driver.toString(), session))) {
      throw new AppError(409, 'This ride is no longer listed.')
    }
    // Drivers can edit a ride, so make sure the passenger agreed to what it says now.
    const isStale =
      (expected.farePerSeat !== undefined && expected.farePerSeat !== ride.farePerSeat) ||
      (expected.departsAt !== undefined && expected.departsAt !== ride.departureAt.getTime())
    if (isStale) {
      throw new AppError(409, 'The driver has just changed this ride. Check the new details and try again.')
    }
    if (seats > freeSeats(ride)) {
      throw new AppError(409, 'Those seats were just taken. Please choose fewer seats.')
    }
    if (
      !PLACES[ride.origin.place].stops.includes(pickup) ||
      !PLACES[ride.destination.place].stops.includes(dropoff)
    ) {
      throw new AppError(400, 'Choose a pickup and drop-off point from the list.')
    }
    const hasBooking = await BookingModel.exists({
      ride: ride._id,
      passenger,
      status: { $in: ['requested', 'confirmed'] },
    }).session(session)
    if (hasBooking) throw new AppError(409, 'You already have a booking on this ride.')

    const [created] = await BookingModel.create(
      [
        {
          code: createCode(),
          ride: ride._id,
          passenger,
          driver: ride.driver,
          contact: { name, phone },
          seats,
          pickup,
          dropoff,
          farePerSeat: ride.farePerSeat,
          totalFare: ride.farePerSeat * seats,
        },
      ],
      { session },
    )
    const saved = await saveNotifications(
      [
        {
          user: ride.driver,
          title: 'New booking request',
          body: `${name} asked for ${seatCount(seats)}. ${describeRoute(ride)}, ${formatDateTime(ride.departureAt)}.`,
          link: '/driver/bookings',
        },
      ],
      session,
    )
    return { booking: created!, notifications: saved }
  })

  pushNotifications(notifications)
  return toPassengerBooking(booking)
}

export async function listBookings(passenger: string) {
  const bookings = await BookingModel.find({ passenger }).sort({ createdAt: -1 }).limit(LIST_LIMIT)
  return toPassengerBookings(bookings)
}

export async function getBooking(passenger: string, code: string) {
  const booking = await BookingModel.findOne({ code, passenger })
  if (!booking) throw new AppError(404, 'We could not find this booking.')
  return toPassengerBooking(booking)
}

/** Reads a booking again after its ride is locked, so its status cannot be out of date. */
async function lockBooking(filter: { code: string; passenger?: string; driver?: string }, session: ClientSession) {
  const found = await BookingModel.findOne(filter).session(session)
  if (!found) throw new AppError(404, 'We could not find this booking.')
  const ride = await lockRide(found.ride, session)
  return { booking: found, ride }
}

export async function cancelBooking(passenger: string, code: string) {
  const { booking, notifications } = await inTransaction(async (session) => {
    const { booking, ride } = await lockBooking({ code, passenger }, session)
    const isConfirmed = booking.status === 'confirmed'
    if (!isConfirmed && booking.status !== 'requested') {
      throw new AppError(409, 'This booking can no longer be cancelled.')
    }

    booking.set({ status: 'cancelled', cancelledBy: 'passenger' })
    await booking.save({ session })
    if (isConfirmed) {
      await RideModel.updateOne(
        { _id: ride._id },
        { $inc: { bookedSeats: -booking.seats } },
        { session },
      )
    }
    const saved = await saveNotifications(
      [
        {
          user: ride.driver,
          title: 'Booking cancelled',
          body: `${booking.contact.name} released ${seatCount(booking.seats)}. ${describeRoute(ride)}, ${formatDateTime(ride.departureAt)}.`,
          link: `/driver/rides/${ride.id}`,
        },
      ],
      session,
    )
    return { booking, notifications: saved }
  })

  pushNotifications(notifications)
  evictUserFromRide(passenger, booking.ride.toString())
  return toPassengerBooking(booking)
}

export async function listRequests(driver: string) {
  const bookings = await BookingModel.find({ driver }).sort({ createdAt: -1 }).limit(LIST_LIMIT)
  return toBookingRequests(bookings)
}

export async function answerRequest(driver: string, code: string, accept: boolean) {
  const { booking, notifications } = await inTransaction(async (session) => {
    const { booking, ride } = await lockBooking({ code, driver }, session)
    if (booking.status !== 'requested') {
      throw new AppError(409, 'This request is no longer waiting for an answer.')
    }
    if (accept && booking.seats > freeSeats(ride)) {
      throw new AppError(409, 'There are not enough seats left for this request.')
    }

    const status: BookingStatus = accept ? 'confirmed' : 'rejected'
    booking.set({ status })
    await booking.save({ session })
    if (accept) {
      await RideModel.updateOne(
        { _id: ride._id },
        { $inc: { bookedSeats: booking.seats } },
        { session },
      )
    }
    const saved = await saveNotifications(
      [
        {
          user: booking.passenger,
          title: accept
            ? `Your ${booking.seats === 1 ? 'seat is' : `${booking.seats} seats are`} confirmed`
            : 'Request not accepted',
          body: `${describeRoute(ride)}, ${formatDateTime(ride.departureAt)}.`,
          link: `/bookings/${booking.code}`,
        },
      ],
      session,
    )
    return { booking, notifications: saved }
  })

  pushNotifications(notifications)
  evictUserFromRide(booking.passenger.toString(), booking.ride.toString())
  const [view] = await toBookingRequests([booking])
  return view
}

/** Lets a driver give up an accepted booking, as passengers can, until the ride starts. */
export async function cancelAccepted(driver: string, code: string) {
  const { booking, notifications } = await inTransaction(async (session) => {
    const { booking, ride } = await lockBooking({ code, driver }, session)
    if (booking.status !== 'confirmed') {
      throw new AppError(409, 'This booking can no longer be cancelled.')
    }
    booking.set({ status: 'cancelled', cancelledBy: 'driver' })
    await booking.save({ session })
    await RideModel.updateOne(
      { _id: ride._id },
      { $inc: { bookedSeats: -booking.seats } },
      { session },
    )
    const saved = await saveNotifications(
      [
        {
          user: booking.passenger,
          title: 'Your driver cancelled your booking',
          body: `${describeRoute(ride)}, ${formatDateTime(ride.departureAt)}. You have nothing to pay.`,
          link: `/bookings/${booking.code}`,
        },
      ],
      session,
    )
    return { booking, notifications: saved }
  })

  pushNotifications(notifications)
  evictUserFromRide(booking.passenger.toString(), booking.ride.toString())
  const [view] = await toBookingRequests([booking])
  return view
}
