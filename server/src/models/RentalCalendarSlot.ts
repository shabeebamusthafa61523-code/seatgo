import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

export const CALENDAR_BLOCK_KINDS = [
  'hold',
  'booking',
  'extension',
  'maintenance',
  'manual',
] as const
export type CalendarBlockKind = (typeof CALENDAR_BLOCK_KINDS)[number]

/** Conflict-safe calendar entries. All writes run inside a MongoDB transaction. */
export interface RentalCalendarSlot {
  vehicle: Types.ObjectId
  operator: Types.ObjectId
  booking?: Types.ObjectId
  kind: CalendarBlockKind
  startsAt: Date
  endsAt: Date
  /** Gap-padded end time used for overlap checks. */
  blockedUntil: Date
  expiresAt?: Date
  note?: string
  createdAt: Date
  updatedAt: Date
}

const rentalCalendarSlotSchema = new Schema<RentalCalendarSlot>(
  {
    vehicle: { type: Schema.Types.ObjectId, ref: 'RentalVehicle', required: true },
    operator: { type: Schema.Types.ObjectId, ref: 'RentalOperatorProfile', required: true },
    booking: { type: Schema.Types.ObjectId, ref: 'RentalBooking' },
    kind: { type: String, enum: CALENDAR_BLOCK_KINDS, required: true },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    blockedUntil: { type: Date, required: true },
    expiresAt: Date,
    note: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true },
)

rentalCalendarSlotSchema.index({ vehicle: 1, startsAt: 1, blockedUntil: 1 })
rentalCalendarSlotSchema.index({ booking: 1 })

export type RentalCalendarSlotDocument = HydratedDocument<RentalCalendarSlot>
export const RentalCalendarSlotModel = model<RentalCalendarSlot>(
  'RentalCalendarSlot',
  rentalCalendarSlotSchema,
)
