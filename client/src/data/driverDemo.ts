import { DRIVERS } from '@/data/drivers'
import { getPlace } from '@/data/places'
import { getDriverRoute } from '@/lib/driverRide'
import { addDays, toIsoDate, today } from '@/lib/date'
import type {
  BookingRequestRecord,
  DriverProfile,
  DriverRideRecord,
  DriverVehicle,
  RequestStatus,
  Review,
  RidePassenger,
} from '@/types/driver'
import type { PlaceId } from '@/types/ride'

export interface DriverData {
  profile: DriverProfile
  vehicles: DriverVehicle[]
  rides: DriverRideRecord[]
  requests: BookingRequestRecord[]
}

const { id, name, rating, vehicle } = DRIVERS[0]

const PROFILE: DriverProfile = {
  id,
  name,
  rating,
  ratingCount: 312,
  phone: '+91 90000 54182',
  licence: { number: 'KL53 20110004182', vehicleClass: 'LMV transport', expiresOn: '2031-08-14' },
}

const VEHICLES: DriverVehicle[] = [
  {
    id: 'v1',
    type: 'MUV',
    model: vehicle.model,
    registration: vehicle.plate,
    colour: vehicle.colour,
    capacity: vehicle.seats,
    photos: [],
  },
]

/** Fictional passengers. */
export const PASSENGERS: RidePassenger[] = [
  { id: 'p3', name: 'Fathima Rasheed', phone: '+91 90000 21103', rating: 4.9, trips: 34 },
  { id: 'p9', name: 'Arjun Prasad', phone: '+91 90000 21109', rating: 4.7, trips: 12 },
  { id: 'p8', name: 'Neethu Varghese', phone: '+91 90000 21108', rating: 4.8, trips: 21 },
  { id: 'p5', name: 'Vishnu Mohan', phone: '+91 90000 21105', rating: 4.6, trips: 8 },
  { id: 'p10', name: 'Sreelakshmi Pillai', phone: '+91 90000 21110', rating: 5, trips: 5 },
  { id: 'p2', name: 'Ajmal Hussain', phone: '+91 90000 21102', rating: 4.8, trips: 47 },
]

export function getReviews(): Review[] {
  const start = today()
  return [
    { id: 'r1', passengerName: 'Fathima Rasheed', rating: 5, date: addDays(start, -2), comment: 'Left exactly on time and drove smoothly the whole way.' },
    { id: 'r2', passengerName: 'Ajmal Hussain', rating: 5, date: addDays(start, -6), comment: 'Clean car and helped with my bags at Mavoor Road.' },
    { id: 'r3', passengerName: 'Neethu Varghese', rating: 4, date: addDays(start, -13), comment: 'Comfortable ride. We stopped a little longer than planned.' },
  ]
}

type SeedRequest = [passenger: number, seats: number, status: RequestStatus]

interface SeedRide {
  id: string
  route: PlaceId[]
  when: { date: string; departure: number }
  fare: number
  offered?: number
  status: DriverRideRecord['status']
  requests: SeedRequest[]
}

/** A time relative to now, rounded down to five minutes. */
function fromNow(minutes: number): SeedRide['when'] {
  const date = new Date(Date.now() + minutes * 60_000)
  const departure = date.getHours() * 60 + Math.floor(date.getMinutes() / 5) * 5
  return { date: toIsoDate(date), departure }
}

const onDay = (offset: number, hour: number, minute = 0): SeedRide['when'] => ({
  date: addDays(today(), offset),
  departure: hour * 60 + minute,
})

export function createDriverData(): DriverData {
  const seeds: SeedRide[] = [
    { id: 'active', route: ['malappuram', 'perinthalmanna'], when: fromNow(-20), fare: 80, status: 'active', requests: [[1, 1, 'accepted'], [4, 2, 'accepted']] },
    { id: 'next', route: ['perinthalmanna', 'malappuram', 'kozhikode'], when: fromNow(150), fare: 210, offered: 5, status: 'scheduled', requests: [[0, 2, 'accepted'], [3, 1, 'pending'], [5, 3, 'pending']] },
    { id: 'tomorrow', route: ['perinthalmanna', 'thrissur', 'kochi'], when: onDay(1, 7, 30), fare: 390, status: 'scheduled', requests: [[2, 1, 'accepted'], [4, 2, 'pending']] },
    { id: 'later', route: ['kochi', 'perinthalmanna'], when: onDay(3, 16), fare: 385, status: 'scheduled', requests: [[1, 1, 'accepted']] },
    { id: 'done1', route: ['kozhikode', 'perinthalmanna'], when: onDay(-1, 9), fare: 205, status: 'completed', requests: [[5, 2, 'accepted'], [2, 1, 'accepted']] },
    { id: 'done2', route: ['perinthalmanna', 'manjeri'], when: onDay(-2, 8, 15), fare: 85, status: 'completed', requests: [[0, 3, 'accepted'], [3, 1, 'accepted']] },
    { id: 'done3', route: ['thrissur', 'perinthalmanna'], when: onDay(-3, 17), fare: 210, status: 'completed', requests: [[4, 2, 'accepted'], [1, 2, 'accepted'], [5, 1, 'accepted']] },
    { id: 'off1', route: ['perinthalmanna', 'thrissur'], when: onDay(-4, 6, 30), fare: 210, status: 'cancelled', requests: [[3, 1, 'closed']] },
    { id: 'done4', route: ['perinthalmanna', 'kozhikode'], when: onDay(-5, 7), fare: 205, status: 'completed', requests: [[5, 1, 'accepted'], [0, 1, 'accepted']] },
    { id: 'done5', route: ['kochi', 'thrissur'], when: onDay(-12, 10), fare: 230, status: 'completed', requests: [[2, 3, 'accepted']] },
    { id: 'done6', route: ['perinthalmanna', 'kochi'], when: onDay(-19, 6), fare: 385, status: 'completed', requests: [[0, 2, 'accepted'], [4, 2, 'accepted']] },
  ]

  const { model, registration, colour, capacity } = VEHICLES[0]
  const rides = seeds.map(({ id: rideId, route, when, fare, offered = capacity, status }): DriverRideRecord => {
    const from = route[0]
    const to = route[route.length - 1]
    const stops = route.slice(1, -1)
    return {
      ...when,
      ...getDriverRoute(from, stops, to),
      id: rideId,
      from,
      to,
      stops,
      status,
      vehicleId: VEHICLES[0].id,
      vehicle: { model, registration, colour },
      totalSeats: capacity,
      offeredSeats: offered,
      farePerSeat: fare,
      luggage: 'medium',
      instructions: 'Please be at the pickup point 10 minutes early.',
      createdAt: Date.now() - 86_400_000,
    }
  })

  const requests = seeds.flatMap(({ id: rideId, route, requests: items, when }) =>
    items.map(([passenger, seats, status], index): BookingRequestRecord => {
      const departed = new Date(`${when.date}T00:00`).getTime() + when.departure * 60_000
      return {
        id: `${rideId}-${index}`,
        rideId,
        passenger: PASSENGERS[passenger],
        pickup: getPlace(route[0]).stops[index % 3],
        dropoff: getPlace(route[route.length - 1]).stops[index % 3],
        seats,
        requestedAt: Math.min(Date.now(), departed) - (index + 1) * 25 * 60_000,
        status,
      }
    }),
  )

  return { profile: PROFILE, vehicles: VEHICLES, rides, requests }
}
