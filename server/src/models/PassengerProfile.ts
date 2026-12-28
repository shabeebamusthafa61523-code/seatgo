import { Schema, model, type Types } from 'mongoose'
import { PLACE_IDS } from '../data/places.js'
import { pointSchema, type PlacePoint } from './geo.js'

export const LANGUAGES = ['en', 'ml', 'hi'] as const

export interface SavedLocation extends PlacePoint {
  _id: Types.ObjectId
  label: string
}

export interface PassengerProfile {
  user: Types.ObjectId
  language: (typeof LANGUAGES)[number]
  savedLocations: SavedLocation[]
  settings: { rideUpdates: boolean; tips: boolean }
  rating: number
  ratingCount: number
  tripsCompleted: number
}

const savedLocationSchema = new Schema<SavedLocation>({
  label: { type: String, required: true, trim: true, maxlength: 24 },
  place: { type: String, enum: PLACE_IDS, required: true },
  location: { type: pointSchema, required: true },
})

const passengerProfileSchema = new Schema<PassengerProfile>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    language: { type: String, enum: LANGUAGES, default: 'en' },
    savedLocations: { type: [savedLocationSchema], default: [] },
    settings: {
      rideUpdates: { type: Boolean, default: true },
      tips: { type: Boolean, default: true },
    },
    rating: { type: Number, min: 0, max: 5, default: 0 },
    ratingCount: { type: Number, min: 0, default: 0 },
    tripsCompleted: { type: Number, min: 0, default: 0 },
  },
  { timestamps: true },
)

passengerProfileSchema.index({ 'savedLocations.location': '2dsphere' })

export const PassengerProfileModel = model<PassengerProfile>(
  'PassengerProfile',
  passengerProfileSchema,
)
