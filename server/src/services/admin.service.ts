import { DriverProfileModel, type VerificationStatus } from '../models/DriverProfile.js'
import { UserModel, type Role } from '../models/User.js'
import { disconnectUser } from '../sockets/index.js'
import { AppError } from '../utils/AppError.js'
import type { PageQuery } from '../validators/common.js'
import { getDriver, getUser, toUserView } from './profile.service.js'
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

export async function listUsers({ role, page, limit }: PageQuery & { role?: Role }) {
  const filter = role ? { roles: role } : {}
  const [users, total] = await Promise.all([
    UserModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    UserModel.countDocuments(filter),
  ])
  return {
    items: users.map((user) => ({ ...toUserView(user), status: user.status })),
    total,
    page,
    limit,
  }
}

export async function setUserStatus(adminId: string, id: string, status: 'active' | 'suspended') {
  if (id === adminId) throw new AppError(409, 'You cannot change your own status')
  const user = await getUser(id)
  user.status = status
  await user.save()
  if (status === 'suspended') {
    await revokeUserSessions(id)
    disconnectUser(id)
  }
  return { ...toUserView(user), status: user.status }
}
