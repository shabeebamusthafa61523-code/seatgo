import type { Types } from 'mongoose'
import { PLACES } from '../data/places.js'
import { BookingModel, type BookingDocument } from '../models/Booking.js'
import { DriverProfileModel } from '../models/DriverProfile.js'
import { PassengerProfileModel } from '../models/PassengerProfile.js'
import { RideModel, type Ride, type RideDocument } from '../models/Ride.js'
import { UserModel } from '../models/User.js'
import { toIsoDate, toMinutes } from '../utils/time.js'
import { formatPhone } from './profile.service.js'

/** These functions return the shapes in client/src/types. */

const BASE_FARE = 20

export const describeRoute = ({ origin, destination }: Pick<Ride, 'origin' | 'destination'>) =>
  `${PLACES[origin.place].name} to ${PLACES[destination.place].name}`

const toSchedule = (ride: RideDocument) => ({
  id: ride.id as string,
  from: ride.origin.place,
  to: ride.destination.place,
  stops: ride.stops.map(({ place }) => place),
  date: toIsoDate(ride.departureAt),
  departure: toMinutes(ride.departureAt),
  durationMin: ride.durationMin,
  distanceKm: ride.distanceKm,
  farePerSeat: ride.farePerSeat,
  luggage: ride.luggage,
  instructions: ride.instructions,
})

/** Rides as passengers see them. Drivers' phone numbers are left out. */
export async function toPassengerRides(rides: RideDocument[]) {
  const ids = rides.map(({ driver }) => driver)
  const [users, profiles] = await Promise.all([
    UserModel.find({ _id: { $in: ids } }).select('name photoUrl'),
    DriverProfileModel.find({ user: { $in: ids } }),
  ])

  return rides.map((ride) => {
    const user = users.find(({ _id }) => _id.equals(ride.driver))
    const profile = profiles.find((item) => item.user.equals(ride.driver))
    const { model, type, colour, registration, seats } = ride.vehicleSnapshot
    const baseFare = Math.min(BASE_FARE, ride.farePerSeat)
    return {
      ...toSchedule(ride),
      baseFare,
      distanceFare: ride.farePerSeat - baseFare,
      seatsAvailable: ride.offeredSeats - ride.bookedSeats,
      driver: {
        id: ride.driver.toString(),
        name: user?.name ?? 'Former driver',
        photoUrl: user?.photoUrl,
        rating: profile?.rating ?? 0,
        trips: profile?.tripsCompleted ?? 0,
        yearsDriving: profile?.yearsDriving ?? 0,
        languages: profile?.languages ?? [],
        vehicle: { model, type, colour, plate: registration, seats },
      },
    }
  })
}

/** Rides as their own driver sees them, with totals. */
export async function toDriverRides(rides: RideDocument[]) {
  const pending = await BookingModel.aggregate<{ _id: Types.ObjectId; count: number }>([
    { $match: { ride: { $in: rides.map(({ _id }) => _id) }, status: 'requested' } },
    { $group: { _id: '$ride', count: { $sum: 1 } } },
  ])

  return rides.map((ride) => {
    const { model, registration, colour } = ride.vehicleSnapshot
    return {
      ...toSchedule(ride),
      vehicleId: ride.vehicle.toString(),
      vehicle: { model, registration, colour },
      totalSeats: ride.totalSeats,
      offeredSeats: ride.offeredSeats,
      bookedSeats: ride.bookedSeats,
      availableSeats: ride.offeredSeats - ride.bookedSeats,
      pendingRequests: pending.find(({ _id }) => _id.equals(ride._id))?.count ?? 0,
      earnings: ride.bookedSeats * ride.farePerSeat,
      status: ride.status,
      createdAt: ride.createdAt.getTime(),
    }
  })
}

const loadRides = (bookings: BookingDocument[]) =>
  RideModel.find({ _id: { $in: bookings.map(({ ride }) => ride) } })

/** Bookings as passengers see them. */
export async function toPassengerBookings(bookings: BookingDocument[]) {
  const documents = await loadRides(bookings)
  const rides = await toPassengerRides(documents)

  return bookings.flatMap((booking) => {
    const ride = rides.find(({ id }) => booking.ride.equals(id))
    if (!ride) return []
    // The client has no "rejected" status, so a refusal is a cancellation by the driver.
    const isRejected = booking.status === 'rejected'
    return {
      id: booking.code,
      ride,
      seats: booking.seats,
      pickup: booking.pickup,
      dropoff: booking.dropoff,
      passenger: { name: booking.contact.name, phone: formatPhone(booking.contact.phone) },
      status: isRejected ? 'cancelled' : booking.status,
      rideStatus: documents.find(({ _id }) => _id.equals(booking.ride))?.status,
      cancelledBy: isRejected ? 'driver' : booking.cancelledBy,
      requestedAt: booking.createdAt.getTime(),
      updatedAt: booking.updatedAt.getTime(),
    }
  })
}

const REQUEST_STATUS = {
  requested: 'pending',
  confirmed: 'accepted',
  completed: 'accepted',
  rejected: 'rejected',
  cancelled: 'closed',
} as const

/** Bookings as drivers see them. The phone number is empty until the driver accepts. */
export async function toBookingRequests(bookings: BookingDocument[]) {
  const ids = bookings.map(({ passenger }) => passenger)
  const [users, profiles, rideDocuments] = await Promise.all([
    UserModel.find({ _id: { $in: ids } }).select('photoUrl'),
    PassengerProfileModel.find({ user: { $in: ids } }),
    loadRides(bookings),
  ])
  const rides = await toDriverRides(rideDocuments)

  return bookings.flatMap((booking) => {
    const ride = rides.find(({ id }) => booking.ride.equals(id))
    if (!ride) return []
    const user = users.find(({ _id }) => _id.equals(booking.passenger))
    const profile = profiles.find((item) => item.user.equals(booking.passenger))
    const status = REQUEST_STATUS[booking.status]
    return {
      id: booking.code,
      rideId: ride.id,
      ride,
      passenger: {
        id: booking.passenger.toString(),
        name: booking.contact.name,
        phone: status === 'accepted' ? formatPhone(booking.contact.phone) : '',
        photoUrl: user?.photoUrl,
        rating: profile?.rating ?? 0,
        trips: profile?.tripsCompleted ?? 0,
      },
      pickup: booking.pickup,
      dropoff: booking.dropoff,
      seats: booking.seats,
      requestedAt: booking.createdAt.getTime(),
      status,
    }
  })
}
