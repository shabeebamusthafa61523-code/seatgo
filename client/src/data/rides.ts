import { DRIVERS } from '@/data/drivers'
import { PLACES, isPlaceId } from '@/data/places'
import { isIsoDate } from '@/lib/date'
import type { PlaceId, Ride, RouteSummary, Vehicle } from '@/types/ride'

const BASE_FARE = 20
const RATE_PER_KM: Record<Vehicle['type'], number> = { Sedan: 2.4, MUV: 2.8 }
const AVERAGE_SPEED_KMH = 34
const FIRST_DEPARTURE = 5 * 60 + 30
const LAST_DEPARTURE = 21 * 60

/** Approximate road distances in km. Keys are sorted alphabetically. */
const DISTANCES: Record<string, number> = {
  'kochi-kozhikode': 186,
  'kochi-malappuram': 140,
  'kochi-manjeri': 155,
  'kochi-perinthalmanna': 130,
  'kochi-thrissur': 75,
  'kozhikode-malappuram': 50,
  'kozhikode-manjeri': 49,
  'kozhikode-perinthalmanna': 66,
  'kozhikode-thrissur': 120,
  'malappuram-manjeri': 13,
  'malappuram-perinthalmanna': 21,
  'malappuram-thrissur': 80,
  'manjeri-perinthalmanna': 24,
  'manjeri-thrissur': 92,
  'perinthalmanna-thrissur': 68,
}

const POPULAR: [PlaceId, PlaceId][] = [
  ['perinthalmanna', 'kozhikode'],
  ['thrissur', 'kochi'],
  ['manjeri', 'kochi'],
  ['malappuram', 'thrissur'],
  ['kozhikode', 'kochi'],
  ['perinthalmanna', 'manjeri'],
]

const roundTo5 = (value: number) => Math.round(value / 5) * 5

function getFare(distanceKm: number, type: Vehicle['type']): number {
  return roundTo5(BASE_FARE + distanceKm * RATE_PER_KM[type])
}

export function getRouteSummary(from: PlaceId, to: PlaceId): RouteSummary {
  const distanceKm = DISTANCES[[from, to].sort().join('-')]
  return {
    from,
    to,
    distanceKm,
    durationMin: roundTo5((distanceKm / AVERAGE_SPEED_KMH) * 60),
    fareFrom: getFare(distanceKm, 'Sedan'),
  }
}

export function getPopularRoutes(): RouteSummary[] {
  return POPULAR.map(([from, to]) => getRouteSummary(from, to))
}

export function getRoutesFrom(from: PlaceId): RouteSummary[] {
  return PLACES.filter((place) => place.id !== from)
    .map((place) => getRouteSummary(from, place.id))
    .sort((a, b) => a.distanceKm - b.distanceKm)
}

/** Repeatable pseudo-random numbers, so a ride keeps its details after a refresh. */
function createRandom(seed: string): () => number {
  let state = 2166136261
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619)
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Every ride scheduled on a route for one day, in departure order. */
export function generateRides(from: PlaceId, to: PlaceId, date: string): Ride[] {
  const random = createRandom(`${from}_${to}_${date}`)
  const { distanceKm, durationMin } = getRouteSummary(from, to)
  const drivers = DRIVERS.map((driver) => ({ driver, order: random() }))
    .sort((a, b) => a.order - b.order)
    .slice(0, 5 + Math.floor(random() * 3))
  const gap = (LAST_DEPARTURE - FIRST_DEPARTURE) / drivers.length

  return drivers.map(({ driver }, index) => {
    const { seats, type } = driver.vehicle
    const farePerSeat = getFare(distanceKm, type)
    return {
      id: [from, to, date, index].join('_'),
      from,
      to,
      date,
      departure: roundTo5(FIRST_DEPARTURE + gap * (index + random() * 0.9)),
      durationMin,
      distanceKm,
      driver,
      seatsAvailable: 1 + Math.floor(random() * seats),
      baseFare: BASE_FARE,
      distanceFare: farePerSeat - BASE_FARE,
      farePerSeat,
    }
  })
}

export function findRide(id: string): Ride | undefined {
  const [from, to, date, index] = id.split('_')
  if (!isPlaceId(from) || !isPlaceId(to) || from === to || !isIsoDate(date ?? null)) return undefined
  return generateRides(from, to, date)[Number(index)]
}
