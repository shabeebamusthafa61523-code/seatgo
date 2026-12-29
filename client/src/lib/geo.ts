const EARTH_RADIUS_KM = 6371

const toRadians = (degrees: number) => (degrees * Math.PI) / 180

/** Straight-line distance in km between two [lng, lat] points using the Haversine formula. */
export function haversineKm(from: [number, number], to: [number, number]): number {
  const [lng1, lat1] = from
  const [lng2, lat2] = to
  const dLat = toRadians(lat2 - lat1)
  const dLng = toRadians(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) ** 2
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function formatDistanceKm(km: number): string {
  if (km < 1) return '< 1 km away'
  return `${Math.round(km)} km away`
}
