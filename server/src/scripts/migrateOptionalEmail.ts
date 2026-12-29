import mongoose from 'mongoose'
import { env } from '../config/env.js'
import { apply, inspect, rollBack } from '../migrations/optionalEmail.js'

/**
 * Checks the database, and changes it only with --apply or --rollback together with
 * --confirm=<target>, where the target is the one printed by the check.
 * See docs/phone-login-migration.md.
 */
const args = process.argv.slice(2)
const action = args.find((arg) => arg === '--apply' || arg === '--rollback')

try {
  // Without these options, connecting would already build the new index.
  await mongoose.connect(env.MONGODB_URI, {
    autoIndex: false,
    autoCreate: false,
    serverSelectionTimeoutMS: 10_000,
  })
  const users = mongoose.connection.collection('users') as unknown as Parameters<typeof inspect>[0]
  const target = `${new URL(env.MONGODB_URI).hostname}/${mongoose.connection.name}`
  console.log(`Database: ${target}`)
  console.log(await inspect(users))

  if (!action) {
    console.log('Checked only. Nothing was changed.')
  } else if (!args.includes(`--confirm=${target}`)) {
    throw new Error(`Nothing was changed. To go ahead, add --confirm=${target}`)
  } else {
    await (action === '--apply' ? apply(users) : rollBack(users))
    console.log(action === '--apply' ? 'Migrated:' : 'Rolled back:', await inspect(users))
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}
