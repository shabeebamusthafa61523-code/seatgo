/** Towns SeatGo covers. IDs and stops match client/src/data/places.ts. */
export const PLACE_IDS = [
  'perinthalmanna',
  'manjeri',
  'malappuram',
  'kozhikode',
  'kochi',
  'thrissur',
] as const

export type PlaceId = (typeof PLACE_IDS)[number]

interface Place {
  name: string
  /** Longitude, then latitude, as GeoJSON requires. Town centres, approximate. */
  coordinates: [number, number]
  stops: string[]
}

export const PLACES: Record<PlaceId, Place> = {
  perinthalmanna: {
    name: 'Perinthalmanna',
    coordinates: [76.2254, 10.976],
    stops: ['KSRTC Bus Stand', 'Angadippuram Railway Station', 'Moulana Hospital Junction'],
  },
  manjeri: {
    name: 'Manjeri',
    coordinates: [76.12, 11.1203],
    stops: ['Kacheripady Bus Stand', 'Government Medical College', 'Central Junction'],
  },
  malappuram: {
    name: 'Malappuram',
    coordinates: [76.0711, 11.051],
    stops: ['Kunnummal KSRTC Stand', 'Kottappadi', 'Up Hill Civil Station'],
  },
  kozhikode: {
    name: 'Kozhikode',
    coordinates: [75.7804, 11.2588],
    stops: ['Mavoor Road Bus Stand', 'Kozhikode Railway Station', 'Medical College Junction'],
  },
  kochi: {
    name: 'Kochi',
    coordinates: [76.2673, 9.9312],
    stops: ['Vyttila Mobility Hub', 'Edappally Junction', 'Ernakulam Junction Station'],
  },
  thrissur: {
    name: 'Thrissur',
    coordinates: [76.2144, 10.5276],
    stops: ['Swaraj Round', 'Sakthan Bus Stand', 'Thrissur Railway Station'],
  },
}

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

const AVERAGE_SPEED_KMH = 34

/** Distance and time through every point of a route, in order. */
export function measureRoute(points: PlaceId[]): { distanceKm: number; durationMin: number } {
  let distanceKm = 0
  let durationMin = 0
  for (const [index, to] of points.entries()) {
    const from = points[index - 1]
    if (!from) continue
    const distance = DISTANCES[[from, to].sort().join('-')]
    if (distance === undefined) throw new Error(`No distance known from ${from} to ${to}`)
    distanceKm += distance
    durationMin += Math.round(((distance / AVERAGE_SPEED_KMH) * 60) / 5) * 5
  }
  return { distanceKm, durationMin }
}
