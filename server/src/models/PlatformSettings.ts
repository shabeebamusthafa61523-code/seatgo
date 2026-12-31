import { Schema, model, type HydratedDocument, type Types } from 'mongoose'

export interface PlatformSettings {
  key: string
  services: {
    rides: boolean
    goods: boolean
    rental: boolean
    assistance: boolean
  }
  maintenance: {
    enabled: boolean
    message: string
  }
  support: {
    phone?: string
    email?: string
    whatsapp?: string
    emergencyPhone?: string
  }
  termsVersion: string
  updatedBy?: Types.ObjectId
  updatedAt: Date
}

export const DEFAULT_PLATFORM_SETTINGS = {
  key: 'default',
  services: {
    rides: true,
    goods: true,
    rental: true,
    assistance: true,
  },
  maintenance: {
    enabled: false,
    message: '',
  },
  support: {
    phone: '',
    email: '',
    whatsapp: '',
    emergencyPhone: '',
  },
  termsVersion: 'v1',
} as const

const platformSettingsSchema = new Schema<PlatformSettings>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    services: {
      rides: { type: Boolean, default: true },
      goods: { type: Boolean, default: true },
      rental: { type: Boolean, default: true },
      assistance: { type: Boolean, default: true },
    },
    maintenance: {
      enabled: { type: Boolean, default: false },
      message: { type: String, trim: true, maxlength: 300, default: '' },
    },
    support: {
      phone: { type: String, trim: true, maxlength: 20, default: '' },
      email: { type: String, trim: true, maxlength: 120, default: '' },
      whatsapp: { type: String, trim: true, maxlength: 120, default: '' },
      emergencyPhone: { type: String, trim: true, maxlength: 20, default: '' },
    },
    termsVersion: { type: String, trim: true, maxlength: 20, default: 'v1' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

export type PlatformSettingsDocument = HydratedDocument<PlatformSettings>
export const PlatformSettingsModel = model<PlatformSettings>(
  'PlatformSettings',
  platformSettingsSchema,
)
