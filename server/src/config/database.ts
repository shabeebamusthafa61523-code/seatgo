import mongoose from 'mongoose'
import { needsEmailMigration } from '../migrations/optionalEmail.js'
import { models } from '../models/index.js'
import { UserModel } from '../models/User.js'
import { env } from './env.js'

mongoose.set('strictQuery', true)

mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected.'))
mongoose.connection.on('reconnected', () => console.log('MongoDB reconnected.'))
mongoose.connection.on('error', (error: Error) => console.error('MongoDB error:', error.message))

/** Connects and builds the indexes, so uniqueness rules hold from the first request. */
export async function connectDatabase(): Promise<void> {
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 })
  await Promise.all(models.map((model) => model.init()))
  console.log('MongoDB connected.')
  if (await needsEmailMigration(UserModel.collection)) {
    console.warn(
      'Only one account can be without an email address. See docs/phone-login-migration.md.',
    )
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect()
}
