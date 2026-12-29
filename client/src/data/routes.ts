import { PLACES } from '@/data/places'
import type { PlaceId, RouteSummary } from '@/types/ride'

const BASE_FARE = 20
const RATE_PER_KM = 2.4
const AVERAGE_SPEED_KMH = 34

/** Approximate road distances in km, as in server/src/data/places.ts. Keys are sorted. */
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

/** Distance, time and a suggested fare. Drivers set the real one. */
export function getRouteSummary(from: PlaceId, to: PlaceId): RouteSummary {
  const distanceKm = DISTANCES[[from, to].sort().join('-')]
  return {
    from,
    to,
    distanceKm,
    durationMin: roundTo5((distanceKm / AVERAGE_SPEED_KMH) * 60),
    fareFrom: roundTo5(BASE_FARE + distanceKm * RATE_PER_KM),
  }
}

export const POPULAR_ROUTES = POPULAR.map(([from, to]) => getRouteSummary(from, to))

/** Nearest first. */
export function getRoutesFrom(from: PlaceId): RouteSummary[] {
  return PLACES.filter((place) => place.id !== from)
    .map((place) => getRouteSummary(from, place.id))
    .sort((a, b) => a.distanceKm - b.distanceKm)
}
