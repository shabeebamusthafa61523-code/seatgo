import 'dotenv/config'
import { z } from 'zod'

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    CLIENT_URL: z.url().transform((value) => new URL(value).origin).default('http://localhost:5173'),
    MONGODB_URI: z
      .string('Set MONGODB_URI to your MongoDB Atlas connection string')
      .trim()
      .regex(/^mongodb(\+srv)?:\/\/.+/, 'Must start with mongodb:// or mongodb+srv://'),
    JWT_ACCESS_SECRET: z
      .string('Set JWT_ACCESS_SECRET to a long random value')
      .min(32, 'Must be at least 32 characters'),
    ACCESS_TOKEN_MINUTES: z.coerce.number().int().min(1).max(60).default(15),
    REFRESH_TOKEN_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('strict'),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
    // Cloudinary storage. Optional at process boot so tests can run without external credentials.
    CLOUDINARY_CLOUD_NAME: z.string().trim().optional(),
    CLOUDINARY_API_KEY: z.string().trim().optional(),
    CLOUDINARY_API_SECRET: z.string().trim().optional(),
    DOCUMENT_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(365),
    DOCUMENT_URL_TTL_SECONDS: z.coerce.number().int().min(30).max(3600).default(300),
    // Optional server-only PIN for the hidden 5-tap admin unlock endpoint. Never sent to the client.
    SUPERADMIN_PIN: z.string().trim().min(4).max(32).optional(),
  })
  .transform((values) => ({
    ...values,
    // Browsers reject SameSite=None cookies that are not Secure.
    COOKIE_SECURE: values.NODE_ENV === 'production' || values.COOKIE_SAME_SITE === 'none',
  }))

const result = envSchema.safeParse(process.env)

if (!result.success) {
  // Only names and messages are printed, never the values.
  console.error(`Invalid environment variables:\n${z.prettifyError(result.error)}`)
  process.exit(1)
}

export const env = result.data
