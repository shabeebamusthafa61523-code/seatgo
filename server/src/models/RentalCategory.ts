import { Schema, model, type HydratedDocument } from 'mongoose'

export interface RentalCategory {
  key: string
  name: string
  description: string
  seats: string
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

const rentalCategorySchema = new Schema<RentalCategory>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: /^[a-z][a-z0-9_]{1,40}$/,
    },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 400 },
    seats: { type: String, required: true, trim: true, maxlength: 40 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
)

export type RentalCategoryDocument = HydratedDocument<RentalCategory>
export const RentalCategoryModel = model<RentalCategory>('RentalCategory', rentalCategorySchema)
