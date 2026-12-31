import { Schema, model, type HydratedDocument } from 'mongoose'

export const JOB_STATUSES = ['pending', 'running', 'done', 'failed'] as const
export type JobStatus = (typeof JOB_STATUSES)[number]

/**
 * Persistent MongoDB-backed scheduled job record.
 * Survives server restarts and uses atomic locking so concurrent workers never double-run a job.
 */
export interface Job {
  type: string
  payload: Record<string, unknown>
  runAt: Date
  status: JobStatus
  attempts: number
  maxAttempts: number
  lockedUntil?: Date
  uniqueKey?: string
  lastError?: string
  completedAt?: Date
  createdAt: Date
  updatedAt: Date
}

const jobSchema = new Schema<Job>(
  {
    type: { type: String, required: true, trim: true, maxlength: 80 },
    payload: { type: Schema.Types.Mixed, default: {} },
    runAt: { type: Date, required: true },
    status: { type: String, enum: JOB_STATUSES, default: 'pending', required: true },
    attempts: { type: Number, default: 0, min: 0 },
    maxAttempts: { type: Number, default: 3, min: 1 },
    lockedUntil: Date,
    uniqueKey: { type: String, unique: true, sparse: true },
    lastError: { type: String, maxlength: 1000 },
    completedAt: Date,
  },
  { timestamps: true },
)

jobSchema.index({ status: 1, runAt: 1 })
jobSchema.index({ status: 1, lockedUntil: 1 })

export type JobDocument = HydratedDocument<Job>
export const JobModel = model<Job>('Job', jobSchema)
