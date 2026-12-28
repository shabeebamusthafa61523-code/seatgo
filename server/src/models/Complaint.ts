import { Schema, model, type Types } from 'mongoose'

/** Schema only. Endpoints come with the support phase. */
export interface Complaint {
  reporter: Types.ObjectId
  against?: Types.ObjectId
  booking?: Types.ObjectId
  category: 'safety' | 'behaviour' | 'vehicle' | 'fare' | 'other'
  description: string
  status: 'open' | 'in_review' | 'resolved' | 'dismissed'
  resolution?: string
  handledBy?: Types.ObjectId
}

const complaintSchema = new Schema<Complaint>(
  {
    reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    against: { type: Schema.Types.ObjectId, ref: 'User' },
    booking: { type: Schema.Types.ObjectId, ref: 'Booking' },
    category: {
      type: String,
      enum: ['safety', 'behaviour', 'vehicle', 'fare', 'other'],
      required: true,
    },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    status: { type: String, enum: ['open', 'in_review', 'resolved', 'dismissed'], default: 'open' },
    resolution: { type: String, maxlength: 2000 },
    handledBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

complaintSchema.index({ status: 1, createdAt: 1 })
complaintSchema.index({ reporter: 1, createdAt: -1 })
complaintSchema.index({ against: 1, createdAt: -1 })

export const ComplaintModel = model<Complaint>('Complaint', complaintSchema)
