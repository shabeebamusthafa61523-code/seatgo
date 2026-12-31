import { connectDatabase, disconnectDatabase } from '../config/database.js'
import { RentalCategoryModel } from '../models/RentalCategory.js'

const STARTING_RENTAL_CATEGORIES = [
  {
    key: 'hatchback',
    name: 'Hatchback',
    description: 'Compact car for city trips and short highway drives',
    seats: '4',
    isActive: true,
  },
  {
    key: 'sedan',
    name: 'Sedan',
    description: 'Comfortable AC sedan for business and family travel',
    seats: '4',
    isActive: true,
  },
  {
    key: 'suv',
    name: 'SUV',
    description: 'Spacious SUV suited for hill stations and long routes',
    seats: '5-7',
    isActive: true,
  },
  {
    key: 'mpv',
    name: 'MPV / Innova',
    description: 'Family carrier with ample luggage space for group trips',
    seats: '6-7',
    isActive: true,
  },
  {
    key: 'luxury',
    name: 'Luxury',
    description: 'Premium chauffeur-driven car for events and executive travel',
    seats: '4',
    isActive: true,
  },
  {
    key: 'tempo_traveller',
    name: 'Tempo Traveller',
    description: 'Large van for group tours, weddings and outstation trips',
    seats: '12-17',
    isActive: true,
  },
] as const

/** Adds starting rental vehicle categories to the database in MONGODB_URI. Existing ones are left as they are. */
try {
  await connectDatabase()
  let added = 0
  for (const category of STARTING_RENTAL_CATEGORIES) {
    const result = await RentalCategoryModel.updateOne(
      { key: category.key },
      { $setOnInsert: category },
      { upsert: true },
    )
    if (result.upsertedCount > 0) added += 1
  }
  console.log(`${added} rental categories added. Existing ones were left as they are.`)
} catch (error) {
  console.error('Could not add rental categories:', error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await disconnectDatabase()
}
