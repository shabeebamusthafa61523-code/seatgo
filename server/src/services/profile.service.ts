import { toPlacePoint } from '../models/geo.js'
import { DriverProfileModel, type DriverProfileDocument } from '../models/DriverProfile.js'
import { PassengerProfileModel } from '../models/PassengerProfile.js'
import { UserModel, type User } from '../models/User.js'
import { AppError } from '../utils/AppError.js'
import { inTransaction } from '../utils/transaction.js'
import type {
  UpdateDriverInput,
  UpdatePassengerInput,
  UpdateUserInput,
} from '../validators/profile.validators.js'

/** "+919000012345" becomes "+91 90000 12345", as the client displays it. */
export const formatPhone = (phone: string) =>
  `${phone.slice(0, 3)} ${phone.slice(3, 8)} ${phone.slice(8)}`

export function toUserView(user: User & { _id: { toString(): string } }) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: formatPhone(user.phone),
    photoUrl: user.photoUrl,
    roles: user.roles,
  }
}

export async function getUser(userId: string) {
  const user = await UserModel.findById(userId)
  if (!user) throw new AppError(404, 'Account not found')
  return user
}

export async function updateUser(userId: string, { photoUrl, ...changes }: UpdateUserInput) {
  const user = await getUser(userId)
  user.set(changes)
  // Null removes the photo; undefined leaves it alone.
  if (photoUrl !== undefined) user.set('photoUrl', photoUrl ?? undefined)
  await user.save()
  return toUserView(user)
}

async function findPassenger(userId: string) {
  const profile = await PassengerProfileModel.findOne({ user: userId })
  if (!profile) throw new AppError(404, 'Passenger profile not found')
  return profile
}

export async function getPassenger(userId: string) {
  const { language, savedLocations, settings, rating, ratingCount, tripsCompleted } =
    await findPassenger(userId)
  return {
    language,
    savedLocations: savedLocations.map(({ _id, label, place }) => ({
      id: _id.toString(),
      label,
      placeId: place,
    })),
    settings: { rideUpdates: settings.rideUpdates, tips: settings.tips },
    rating,
    ratingCount,
    trips: tripsCompleted,
  }
}

export async function updatePassenger(
  userId: string,
  { savedLocations, ...changes }: UpdatePassengerInput,
) {
  const profile = await findPassenger(userId)
  profile.set(changes)
  if (savedLocations) {
    profile.set(
      'savedLocations',
      savedLocations.map(({ label, placeId }) => ({ label, ...toPlacePoint(placeId) })),
    )
  }
  await profile.save()
  return getPassenger(userId)
}

export async function findDriver(userId: string): Promise<DriverProfileDocument> {
  const profile = await DriverProfileModel.findOne({ user: userId })
  if (!profile) throw new AppError(404, 'Driver profile not found')
  return profile
}

export async function getDriver(userId: string) {
  const [user, profile] = await Promise.all([getUser(userId), findDriver(userId)])
  const { licence } = profile
  return {
    id: userId,
    name: user.name,
    phone: formatPhone(user.phone),
    photoUrl: user.photoUrl,
    licence: licence
      ? {
          number: licence.number,
          vehicleClass: licence.vehicleClass,
          expiresOn: licence.expiresOn,
        }
      : null,
    yearsDriving: profile.yearsDriving,
    languages: profile.languages,
    rating: profile.rating,
    ratingCount: profile.ratingCount,
    trips: profile.tripsCompleted,
    verificationStatus: profile.verificationStatus,
    verificationNote: profile.verificationNote,
  }
}

export async function updateDriver(userId: string, changes: UpdateDriverInput) {
  const profile = await findDriver(userId)
  const { licence } = changes
  const isNewLicence = licence && licence.number !== profile.licence?.number
  profile.set(changes)
  // A verification covers one licence. A different one has to be checked again.
  if (isNewLicence && profile.verificationStatus !== 'unverified') {
    profile.set({
      verificationStatus: 'unverified',
      verificationNote: 'Your licence number changed. Submit it for verification again.',
      verifiedAt: undefined,
      verifiedBy: undefined,
    })
  }
  await profile.save()
  return getDriver(userId)
}

/** Lets an existing passenger start driving with the same account. */
export async function becomeDriver(userId: string) {
  await inTransaction(async (session) => {
    const result = await UserModel.updateOne(
      { _id: userId, roles: { $ne: 'driver' } },
      { $addToSet: { roles: 'driver' } },
      { session },
    )
    if (!result.modifiedCount) throw new AppError(409, 'You already have a driver profile')
    await DriverProfileModel.create([{ user: userId }], { session })
  })
  return getDriver(userId)
}
