import { isPlaceId } from '@/data/places'
import type { District, GoodsBookingDraft } from '@/types/goods'

export type LocationSide = 'pickup' | 'delivery'
export interface Pin {
  lat: number
  lng: number
}

/** Reads what LocationFields holds. */
export function readLocation(form: FormData, side: LocationSide): GoodsBookingDraft[LocationSide] {
  const text = (name: string) => String(form.get(`${side}.${name}`) ?? '').trim()
  const place = text('place')
  const pin = text('pin')
  return {
    ...(isPlaceId(place)
      ? { place }
      : {
          locality: text('locality'),
          ...(text('district') && { district: text('district') as District }),
        }),
    ...(pin && { pin: JSON.parse(pin) as Pin }),
    address: text('address'),
  }
}
