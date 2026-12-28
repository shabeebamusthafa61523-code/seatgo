import { getReviews as buildReviews } from '@/data/driverDemo'
import { formatDay, formatTime } from '@/lib/date'
import { arrivesAt, canStart, departsAt, getDriverRoute } from '@/lib/driverRide'
import { mockRequest } from '@/services/mock'
import { listRequests, loadDriverData, saveDriverData, withTotals } from '@/services/mockDriver'
import type {
  BookingRequest,
  DriverProfile,
  DriverRide,
  DriverRideRecord,
  DriverVehicle,
  PostRideInput,
  Review,
  VehicleInput,
} from '@/types/driver'

export const getProfile = (): Promise<DriverProfile> =>
  mockRequest(() => loadDriverData().profile, 300)

export const getReviews = (): Promise<Review[]> => mockRequest(buildReviews, 300)

export const getVehicles = (): Promise<DriverVehicle[]> =>
  mockRequest(() => loadDriverData().vehicles, 300)

export const getRequests = (): Promise<BookingRequest[]> =>
  mockRequest(() => listRequests(loadDriverData()), 400)

export function getRides(): Promise<DriverRide[]> {
  return mockRequest(() => {
    const data = loadDriverData()
    return data.rides.map((ride) => withTotals(ride, data))
  }, 400)
}

export function updateProfile(changes: Partial<DriverProfile>): Promise<void> {
  return mockRequest(() => {
    const data = loadDriverData()
    saveDriverData({ ...data, profile: { ...data.profile, ...changes } })
  })
}

export function saveVehicle({ id = crypto.randomUUID(), ...input }: VehicleInput) {
  return mockRequest((): DriverVehicle => {
    const data = loadDriverData()
    const vehicle = { ...input, id }
    if (data.vehicles.some((item) => item.id !== id && item.registration === input.registration)) {
      throw new Error('You have already added a vehicle with this registration number.')
    }

    const openRide = data.rides.find(
      ({ vehicleId, status, totalSeats }) =>
        vehicleId === id &&
        (status === 'scheduled' || status === 'active') &&
        totalSeats > input.capacity,
    )
    if (openRide) {
      throw new Error(
        `Your ride on ${formatDay(openRide.date)} uses ${openRide.totalSeats} seats. Finish or cancel it before lowering the capacity.`,
      )
    }

    const exists = data.vehicles.some((item) => item.id === id)
    const vehicles = exists
      ? data.vehicles.map((item) => (item.id === id ? vehicle : item))
      : [...data.vehicles, vehicle]
    saveDriverData({ ...data, vehicles })
    return vehicle
  })
}

export function postRide(input: PostRideInput) {
  return mockRequest((): DriverRideRecord => {
    const data = loadDriverData()
    const vehicle = data.vehicles.find(({ id }) => id === input.vehicleId)
    if (!vehicle) throw new Error('Choose a vehicle for this ride.')

    const ride: DriverRideRecord = {
      ...input,
      ...getDriverRoute(input.from, input.stops, input.to),
      id: crypto.randomUUID(),
      vehicle: {
        model: vehicle.model,
        registration: vehicle.registration,
        colour: vehicle.colour,
      },
      status: 'scheduled',
      createdAt: Date.now(),
    }

    const clash = data.rides.find(
      (other) =>
        (other.status === 'scheduled' || other.status === 'active') &&
        departsAt(ride) < arrivesAt(other) &&
        arrivesAt(ride) > departsAt(other),
    )
    if (clash) {
      const { date, departure, durationMin } = clash
      throw new Error(
        `This overlaps your ride on ${formatDay(date)}, ${formatTime(departure)} to ${formatTime(departure + durationMin)}. Choose another time.`,
      )
    }

    saveDriverData({ ...data, rides: [...data.rides, ride] })
    return ride
  }, 800)
}

export type RideAction = 'start' | 'complete' | 'cancel'

export function changeRide({ id, action }: { id: string; action: RideAction }): Promise<void> {
  return mockRequest(() => {
    const data = loadDriverData()
    const ride = data.rides.find((item) => item.id === id)
    if (!ride) throw new Error('We could not find this ride.')
    if (ride.status !== (action === 'complete' ? 'active' : 'scheduled')) {
      throw new Error('This ride has already changed. Refresh and try again.')
    }
    if (action === 'start') {
      if (!canStart(ride)) throw new Error('You can start a ride from one hour before departure.')
      if (data.rides.some(({ status }) => status === 'active')) {
        throw new Error('Complete your active ride before starting another.')
      }
    }

    const status = action === 'start' ? 'active' : action === 'complete' ? 'completed' : 'cancelled'
    saveDriverData({
      ...data,
      rides: data.rides.map((item) => (item.id === id ? { ...item, status } : item)),
      requests: data.requests.map((request) => {
        const isOpen =
          request.status === 'pending' || (action === 'cancel' && request.status === 'accepted')
        return request.rideId === id && isOpen ? { ...request, status: 'closed' } : request
      }),
    })
  })
}

export function answerRequest({ id, accept }: { id: string; accept: boolean }): Promise<void> {
  return mockRequest(() => {
    const data = loadDriverData()
    const request = listRequests(data).find((item) => item.id === id)
    if (!request || request.status !== 'pending') {
      throw new Error('This request is no longer waiting for an answer.')
    }
    if (accept && request.seats > request.ride.availableSeats) {
      throw new Error('There are not enough seats left for this request.')
    }

    saveDriverData({
      ...data,
      requests: data.requests.map((item) =>
        item.id === id ? { ...item, status: accept ? 'accepted' : 'rejected' } : item,
      ),
    })
  })
}
