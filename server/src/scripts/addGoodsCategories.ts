import { connectDatabase, disconnectDatabase } from '../config/database.js'
import { addStartingCategories } from '../services/goodsPricing.service.js'

/** Adds the six starting vehicle categories, without prices, to the database in MONGODB_URI. */
try {
  await connectDatabase()
  const added = await addStartingCategories()
  console.log(`${added} goods vehicle categories added. Existing ones were left as they are.`)
} catch (error) {
  console.error('Could not add the categories:', error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await disconnectDatabase()
}
