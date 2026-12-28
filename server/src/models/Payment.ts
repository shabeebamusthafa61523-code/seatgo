import { Schema, model, type Types } from 'mongoose'

/** Schema only. Nothing creates or processes payments yet. */
export interface Payment {
  booking: Types.ObjectId
  passenger: Types.ObjectId
  driver: Types.ObjectId
  /** Rupees. */
  amount: number
  currency: 'INR'
  method: 'cash' | 'upi' | 'card'
  status: 'pending' | 'paid' | 'failed' | 'refunded'
  providerReference?: string
  paidAt?: Date
}

const paymentSchema = new Schema<Payment>(
  {
    booking: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    passenger: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    driver: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['INR'], default: 'INR' },
    method: { type: String, enum: ['cash', 'upi', 'card'], required: true },
    status: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending' },
    providerReference: String,
    paidAt: Date,
  },
  { timestamps: true },
)

paymentSchema.index({ driver: 1, createdAt: -1 })
paymentSchema.index({ passenger: 1, createdAt: -1 })

export const PaymentModel = model<Payment>('Payment', paymentSchema)
