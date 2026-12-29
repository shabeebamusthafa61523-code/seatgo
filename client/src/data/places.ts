import type { Place, PlaceId } from '@/types/ride'

export const PLACES: Place[] = [
  {
    id: 'perinthalmanna',
    name: 'Perinthalmanna',
    nameMl: 'പെരിന്തൽമണ്ണ',
    district: 'Malappuram district',
    coordinates: [76.2254, 10.976],
    stops: ['KSRTC Bus Stand', 'Angadippuram Railway Station', 'Moulana Hospital Junction'],
  },
  {
    id: 'manjeri',
    name: 'Manjeri',
    nameMl: 'മഞ്ചേരി',
    district: 'Malappuram district',
    coordinates: [76.12, 11.1203],
    stops: ['Kacheripady Bus Stand', 'Government Medical College', 'Central Junction'],
  },
  {
    id: 'malappuram',
    name: 'Malappuram',
    nameMl: 'മലപ്പുറം',
    district: 'Malappuram district',
    coordinates: [76.0711, 11.051],
    stops: ['Kunnummal KSRTC Stand', 'Kottappadi', 'Up Hill Civil Station'],
  },
  {
    id: 'kozhikode',
    name: 'Kozhikode',
    nameMl: 'കോഴിക്കോട്',
    district: 'Kozhikode district',
    coordinates: [75.7804, 11.2588],
    stops: ['Mavoor Road Bus Stand', 'Kozhikode Railway Station', 'Medical College Junction'],
  },
  {
    id: 'kochi',
    name: 'Kochi',
    nameMl: 'കൊച്ചി',
    district: 'Ernakulam district',
    coordinates: [76.2673, 9.9312],
    stops: ['Vyttila Mobility Hub', 'Edappally Junction', 'Ernakulam Junction Station'],
  },
  {
    id: 'thrissur',
    name: 'Thrissur',
    nameMl: 'തൃശ്ശൂർ',
    district: 'Thrissur district',
    coordinates: [76.2144, 10.5276],
    stops: ['Swaraj Round', 'Sakthan Bus Stand', 'Thrissur Railway Station'],
  },
]

const placesById = new Map<string, Place>(PLACES.map((place) => [place.id, place]))

export function isPlaceId(value: string | null | undefined): value is PlaceId {
  return value != null && placesById.has(value)
}

export function getPlace(id: PlaceId): Place {
  return placesById.get(id)!
}
