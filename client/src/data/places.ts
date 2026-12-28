import type { Place, PlaceId } from '@/types/ride'

export const PLACES: Place[] = [
  {
    id: 'perinthalmanna',
    name: 'Perinthalmanna',
    nameMl: 'പെരിന്തൽമണ്ണ',
    district: 'Malappuram district',
    stops: ['KSRTC Bus Stand', 'Angadippuram Railway Station', 'Moulana Hospital Junction'],
  },
  {
    id: 'manjeri',
    name: 'Manjeri',
    nameMl: 'മഞ്ചേരി',
    district: 'Malappuram district',
    stops: ['Kacheripady Bus Stand', 'Government Medical College', 'Central Junction'],
  },
  {
    id: 'malappuram',
    name: 'Malappuram',
    nameMl: 'മലപ്പുറം',
    district: 'Malappuram district',
    stops: ['Kunnummal KSRTC Stand', 'Kottappadi', 'Up Hill Civil Station'],
  },
  {
    id: 'kozhikode',
    name: 'Kozhikode',
    nameMl: 'കോഴിക്കോട്',
    district: 'Kozhikode district',
    stops: ['Mavoor Road Bus Stand', 'Kozhikode Railway Station', 'Medical College Junction'],
  },
  {
    id: 'kochi',
    name: 'Kochi',
    nameMl: 'കൊച്ചി',
    district: 'Ernakulam district',
    stops: ['Vyttila Mobility Hub', 'Edappally Junction', 'Ernakulam Junction Station'],
  },
  {
    id: 'thrissur',
    name: 'Thrissur',
    nameMl: 'തൃശ്ശൂർ',
    district: 'Thrissur district',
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
