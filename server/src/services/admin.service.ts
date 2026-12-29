import type { Model, QueryFilter } from 'mongoose'
import { BookingModel, type Booking, type BookingDocument } from '../models/Booking.js'
import { DriverProfileModel, type VerificationStatus } from '../models/DriverProfile.js'
import { RideModel, type Ride, type RideDocument } from '../models/Ride.js'
import { UserModel, type User, type UserDocument } from '../models/User.js'
import { disconnectUser } from '../sockets/index.js'
import { AppError } from '../utils/AppError.js'
import { addDays, fromIst } from '../utils/time.js'
import { inTransaction } from '../utils/transaction.js'
import type {
  ListBookingsQuery,
  ListRidesQuery,
  ListUsersQuery,
  UserStatusInput,
} from '../validators/admin.validators.js'
import type { PageQuery } from '../validators/common.js'
import { recordAudit } from './audit.service.js'
import { getDriver, getUser, toUserView } from './profile.service.js'
import { toDriverRides } from './ride.views.js'
import { revokeUserSessions } from './token.service.js'
import { listVehicles } from './vehicle.service.js'
import { listDocuments } from './verification.service.js'

export async function listDrivers({ status, page, limit }: PageQuery & { status: VerificationStatus }) {
  const filter = { verificationStatus: status }
  const [profiles, total] = await Promise.all([
    // Longest wait first.
    DriverProfileModel.find(filter)
      .sort({ updatedAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    DriverProfileModel.countDocuments(filter),
  ])
  const items = await Promise.all(profiles.map(({ user }) => getDriver(user.toString())))
  return { items, total, page, limit }
}

export async function getDriverForReview(id: string) {
  const [driver, vehicles, documents] = await Promise.all([
    getDriver(id),
    listVehicles(id),
    listDocuments(id),
  ])
  return { ...driver, vehicles, documents }
}

/** Matches the typed text itself, whatever characters it holds. */
const contains = (text: string) => ({
  $regex: text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  $options: 'i',
})

/** Lists show just enough of a number to tell people apart. The details page has all of it. */
const maskPhone = (phone: string) => `••••• ••${phone.slice(-3)}`

const toUserRow = (user: UserDocument) => ({
  id: user.id as string,
  name: user.name,
  phone: maskPhone(user.phone),
  roles: user.roles,
  status: user.status,
  createdAt: user.createdAt.getTime(),
})

export async function listUsers({ role, status, search, page, limit }: ListUsersQuery) {
  const digits = search?.replace(/[\s().+-]/g, '') ?? ''
  const filter: QueryFilter<User> = {
    ...(role && { roles: role }),
    ...(status && { status }),
    ...(search && (/^\d{4,}$/.test(digits) ? { phone: contains(digits) } : { name: contains(search) })),
  }
  const [users, total] = await Promise.all([
    UserModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    UserModel.countDocuments(filter),
  ])
  return { items: users.map(toUserRow), total, page, limit }
}

export async function getUserDetails(id: string) {
  const user = await getUser(id)
  const [driver, bookings, rides] = await Promise.all([
    user.roles.includes('driver') ? getDriver(id) : null,
    BookingModel.countDocuments({ passenger: id }),
    RideModel.countDocuments({ driver: id }),
  ])
  return {
    ...toUserView(user),
    status: user.status,
    createdAt: user.createdAt.getTime(),
    verificationStatus: driver?.verificationStatus,
    bookings,
    rides,
  }
}

export async function setUserStatus(
  adminId: string,
  id: string,
  { status, reason }: UserStatusInput,
) {
  if (id === adminId) throw new AppError(409, 'You cannot change your own status')
  await inTransaction(async (session) => {
    const user = await UserModel.findById(id).session(session)
    if (!user) throw new AppError(404, 'Account not found')
    if (user.status === status) return
    user.status = status
    await user.save({ session })
    if (status === 'suspended') await revokeUserSessions(id, { session })
    await recordAudit(
      {
        admin: adminId,
        action: status === 'suspended' ? 'user.suspended' : 'user.reactivated',
        target: id,
        summary: user.name,
        reason,
      },
      session,
    )
  })
  if (status === 'suspended') disconnectUser(id)
  return getUserDetails(id)
}

/** Counts documents by the value of their status. */
async function countByStatus<Item extends { status: string }>(collection: Model<Item>) {
  const groups = await collection.aggregate<{ _id: Item['status']; count: number }>([
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ])
  const count = (status: Item['status']) => groups.find(({ _id }) => _id === status)?.count ?? 0
  return { count, total: groups.reduce((sum, group) => sum + group.count, 0) }
}

export async function getStats() {
  const [passengers, drivers, suspended, pending, verified, rides, bookings] = await Promise.all([
    // Drivers can travel too, so they are left out here to count nobody twice.
    UserModel.countDocuments({ roles: { $eq: 'passenger', $ne: 'driver' } }),
    UserModel.countDocuments({ roles: 'driver' }),
    UserModel.countDocuments({ status: 'suspended' }),
    DriverProfileModel.countDocuments({ verificationStatus: 'pending' }),
    DriverProfileModel.countDocuments({ verificationStatus: 'verified' }),
    countByStatus(RideModel),
    countByStatus(BookingModel),
  ])
  return {
    users: { passengers, drivers, suspended },
    verifications: { pending, verified },
    rides: {
      total: rides.total,
      scheduled: rides.count('scheduled'),
      active: rides.count('active'),
      completed: rides.count('completed'),
      cancelled: rides.count('cancelled'),
    },
    bookings: {
      total: bookings.total,
      requested: bookings.count('requested'),
      confirmed: bookings.count('confirmed'),
      completed: bookings.count('completed'),
      cancelled: bookings.count('cancelled') + bookings.count('rejected'),
    },
  }
}

const findIdsByName = async (name: string) =>
  (await UserModel.find({ name: contains(name) }).select('_id').limit(500)).map(({ _id }) => _id)

async function toAdminRides(rides: RideDocument[]) {
  const [views, drivers] = await Promise.all([
    toDriverRides(rides),
    UserModel.find({ _id: { $in: rides.map(({ driver }) => driver) } }).select('name'),
  ])
  return rides.map((ride, index) => ({
    ...views[index]!,
    driver: {
      id: ride.driver.toString(),
      name: drivers.find(({ _id }) => _id.equals(ride.driver))?.name ?? 'Former driver',
    },
  }))
}

export async function listRides({ status, date, search, page, limit }: ListRidesQuery) {
  const dayStart = date && fromIst(date, 0)
  const filter: QueryFilter<Ride> = {
    ...(status && { status }),
    ...(dayStart && { departureAt: { $gte: dayStart, $lt: addDays(dayStart, 1) } }),
    ...(search && { driver: { $in: await findIdsByName(search) } }),
  }
  const [rides, total] = await Promise.all([
    RideModel.find(filter)
      .sort({ departureAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    RideModel.countDocuments(filter),
  ])
  return { items: await toAdminRides(rides), total, page, limit }
}

/** Contact details stay on the user page, where they are looked up one person at a time. */
async function toAdminBookings(bookings: BookingDocument[]) {
  const rides = await toAdminRides(
    await RideModel.find({ _id: { $in: bookings.map(({ ride }) => ride) } }),
  )
  return bookings.map((booking) => {
    const ride = rides.find(({ id }) => booking.ride.equals(id))
    return {
      id: booking.code,
      passenger: { id: booking.passenger.toString(), name: booking.contact.name },
      driver: { id: booking.driver.toString(), name: ride?.driver.name ?? 'Former driver' },
      ride: ride && {
        id: ride.id,
        from: ride.from,
        to: ride.to,
        date: ride.date,
        departure: ride.departure,
        status: ride.status,
      },
      seats: booking.seats,
      pickup: booking.pickup,
      dropoff: booking.dropoff,
      totalFare: booking.totalFare,
      status: booking.status,
      cancelledBy: booking.cancelledBy,
      createdAt: booking.createdAt.getTime(),
      updatedAt: booking.updatedAt.getTime(),
    }
  })
}

export async function getRideDetails(id: string) {
  const ride = await RideModel.findById(id)
  if (!ride) throw new AppError(404, 'We could not find this ride.')
  const bookings = await BookingModel.find({ ride: id }).sort({ createdAt: -1 })
  const [view] = await toAdminRides([ride])
  return { ...view!, bookings: await toAdminBookings(bookings) }
}

export async function listBookings({ status, search, page, limit }: ListBookingsQuery) {
  const isCode = search !== undefined && /^SG[A-Z0-9]{6}$/i.test(search)
  const filter: QueryFilter<Booking> = {
    ...(status && { status }),
    ...(search && (isCode ? { code: search.toUpperCase() } : { 'contact.name': contains(search) })),
  }
  const [bookings, total] = await Promise.all([
    BookingModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    BookingModel.countDocuments(filter),
  ])
  return { items: await toAdminBookings(bookings), total, page, limit }
}

export async function getBookingDetails(code: string) {
  const booking = await BookingModel.findOne({ code })
  if (!booking) throw new AppError(404, 'We could not find this booking.')
  const [view] = await toAdminBookings([booking])
  return view!
}
