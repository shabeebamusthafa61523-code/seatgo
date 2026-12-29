import { connectDatabase, disconnectDatabase } from '../config/database.js'
import { DriverProfileModel } from '../models/DriverProfile.js'
import { PassengerProfileModel } from '../models/PassengerProfile.js'
import { UserModel, type Role } from '../models/User.js'
import { VehicleModel } from '../models/Vehicle.js'
import { hashPassword } from '../utils/password.js'

interface SeedAccount {
  label: string
  name: string
  email: string
  phone: string
  password: string
  roles: Role[]
}

const ACCOUNTS: SeedAccount[] = [
  {
    label: 'Super Admin',
    name: 'Super Admin',
    email: 'admin@seatgo.in',
    phone: '+919800000001',
    password: 'Admin@SeatGo2026',
    roles: ['admin'],
  },
  {
    label: 'Taxi Driver',
    name: 'Arun Taxi Driver',
    email: 'driver@seatgo.in',
    phone: '+919800000002',
    password: 'Driver@SeatGo2026',
    roles: ['passenger', 'driver'],
  },
  {
    label: 'Customer',
    name: 'Meera Customer',
    email: 'customer@seatgo.in',
    phone: '+919800000003',
    password: 'Customer@SeatGo2026',
    roles: ['passenger'],
  },
]

async function upsertUser(account: SeedAccount) {
  const passwordHash = await hashPassword(account.password)
  const existing = await UserModel.findOne({ email: account.email })

  if (existing) {
    existing.name = account.name
    existing.phone = account.phone
    existing.passwordHash = passwordHash
    existing.roles = account.roles
    existing.status = 'active'
    await existing.save()
    return { user: existing, action: 'updated' as const }
  }

  const user = await UserModel.create({
    name: account.name,
    email: account.email,
    phone: account.phone,
    passwordHash,
    roles: account.roles,
    status: 'active',
  })
  return { user, action: 'created' as const }
}

try {
  await connectDatabase()

  let adminId: string | undefined

  for (const account of ACCOUNTS) {
    const { user, action } = await upsertUser(account)
    console.log(`${account.label}: ${action} (${user.email})`)

    if (account.roles.includes('admin')) {
      adminId = user._id.toString()
    }

    if (account.roles.includes('passenger')) {
      await PassengerProfileModel.findOneAndUpdate(
        { user: user._id },
        { $setOnInsert: { user: user._id } },
        { upsert: true, returnDocument: 'after' },
      )
    }

    if (account.roles.includes('driver')) {
      await DriverProfileModel.findOneAndUpdate(
        { user: user._id },
        {
          $set: {
            licence: {
              number: 'KL0720240001234',
              vehicleClass: 'LMV-TR',
              expiresOn: '2030-12-31',
            },
            yearsDriving: 6,
            languages: ['Malayalam', 'English'],
            verificationStatus: 'verified',
            verificationNote: 'Seeded and verified',
            verifiedAt: new Date(),
            ...(adminId ? { verifiedBy: adminId } : {}),
          },
        },
        { upsert: true, returnDocument: 'after' },
      )

      await VehicleModel.findOneAndUpdate(
        { driver: user._id, registration: 'KL07CD1234' },
        {
          $set: {
            vehicleType: 'Sedan',
            vehicleModel: 'Swift Dzire',
            colour: 'White',
            capacity: 4,
            isApproved: true,
          },
        },
        { upsert: true, returnDocument: 'after' },
      )
      console.log('  Driver profile verified & sample vehicle KL07CD1234 approved.')
    }
  }
} catch (error) {
  console.error('Seed failed:', error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  await disconnectDatabase()
}
