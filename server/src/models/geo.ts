import { Schema } from 'mongoose'
import { PLACES, PLACE_IDS, type PlaceId } from '../data/places.js'

export interface GeoPoint {
  type: 'Point'
  /** Longitude, then latitude. */
  coordinates: number[]
}

export interface PlacePoint {
  place: PlaceId
  location: GeoPoint
}

export const pointSchema = new Schema<GeoPoint>(
  {
    type: { type: String, enum: ['Point'], required: true, default: 'Point' },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: ([lng, lat, ...rest]: number[]) =>
          lng !== undefined &&
          lat !== undefined &&
          rest.length === 0 &&
          Math.abs(lng) <= 180 &&
          Math.abs(lat) <= 90,
        message: 'Coordinates must be [longitude, latitude]',
      },
    },
  },
  { _id: false },
)

export const placePointSchema = new Schema<PlacePoint>(
  {
    place: { type: String, enum: PLACE_IDS, required: true },
    location: { type: pointSchema, required: true },
  },
  { _id: false },
)

export function toPlacePoint(place: PlaceId): PlacePoint {
  return { place, location: { type: 'Point', coordinates: PLACES[place].coordinates } }
}
