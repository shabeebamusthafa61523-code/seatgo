import { connectDatabase, disconnectDatabase } from '../config/database.js'
import { createUser } from '../services/auth.service.js'
import { inTransaction } from '../utils/transaction.js'
import { registerSchema } from '../validators/auth.validators.js'

/** Creates an admin from ADMIN_NAME, ADMIN_EMAIL, ADMIN_PHONE and ADMIN_PASSWORD. */
const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PHONE, ADMIN_PASSWORD } = process.env
const result = registerSchema.safeParse({
  name: ADMIN_NAME,
  email: ADMIN_EMAIL,
  phone: ADMIN_PHONE,
  password: ADMIN_PASSWORD,
})

if (!result.success) {
  console.error('Set ADMIN_NAME, ADMIN_EMAIL, ADMIN_PHONE and ADMIN_PASSWORD:')
  for (const { path, message } of result.error.issues) console.error(`- ${path.join('.')}: ${message}`)
  process.exit(1)
}

try {
  await connectDatabase()
  await inTransaction((session) => createUser(result.data, ['admin'], session))
  console.log(`Admin account created for ${result.data.email}`)
} catch (error) {
  console.error('Could not create the admin:', error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await disconnectDatabase()
}
