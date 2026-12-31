import { Schema, model, type HydratedDocument } from 'mongoose'

export interface AssistanceSettings {
  key: string
  startRadiusKm: number
  radiusStepKm: number
  maxRadiusKm: number
  providersPerWave: number
  offerSeconds: number
  maxWaves: number
  cancellationFeeRs: number
  freeCancelMinutes: number
  staleLocationMinutes: number
  requiredDocuments: string[]
  updatedAt: Date
}

export const DEFAULT_ASSISTANCE_SETTINGS = {
  key: 'default',
  startRadiusKm: 10,
  radiusStepKm: 10,
  maxRadiusKm: 50,
  providersPerWave: 3,
  offerSeconds: 45,
  maxWaves: 4,
  cancellationFeeRs: 100,
  freeCancelMinutes: 5,
  staleLocationMinutes: 15,
  requiredDocuments: ['id_proof', 'trade_licence'],
} as const

const assistanceSettingsSchema = new Schema<AssistanceSettings>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    startRadiusKm: { type: Number, required: true, min: 1, max: 200, default: 10 },
    radiusStepKm: { type: Number, required: true, min: 1, max: 100, default: 10 },
    maxRadiusKm: { type: Number, required: true, min: 1, max: 300, default: 50 },
    providersPerWave: { type: Number, required: true, min: 1, max: 20, default: 3 },
    offerSeconds: { type: Number, required: true, min: 15, max: 300, default: 45 },
    maxWaves: { type: Number, required: true, min: 1, max: 10, default: 4 },
    cancellationFeeRs: { type: Number, required: true, min: 0, max: 10_000, default: 100 },
    freeCancelMinutes: { type: Number, required: true, min: 0, max: 60, default: 5 },
    staleLocationMinutes: { type: Number, required: true, min: 1, max: 120, default: 15 },
    requiredDocuments: { type: [String], default: ['id_proof', 'trade_licence'] },
  },
  { timestamps: true },
)

export type AssistanceSettingsDocument = HydratedDocument<AssistanceSettings>
export const AssistanceSettingsModel = model<AssistanceSettings>(
  'AssistanceSettings',
  assistanceSettingsSchema,
)

export interface CoverageArea {
  name: string
  service: 'assistance' | 'rental'
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

const coverageAreaSchema = new Schema<CoverageArea>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    service: { type: String, enum: ['assistance', 'rental'], required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
)

coverageAreaSchema.index({ service: 1, name: 1 }, { unique: true })

export type CoverageAreaDocument = HydratedDocument<CoverageArea>
export const CoverageAreaModel = model<CoverageArea>('CoverageArea', coverageAreaSchema)
