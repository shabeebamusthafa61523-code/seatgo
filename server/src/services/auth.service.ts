import { createHash, timingSafeEqual } from 'node:crypto'
import type { ClientSession } from 'mongoose'
import { env } from '../config/env.js'
import { DriverProfileModel } from '../models/DriverProfile.js'
import { PassengerProfileModel } from '../models/PassengerProfile.js'
import { UserModel, type Role, type User } from '../models/User.js'
import { AppError } from '../utils/AppError.js'
import { hashPassword, verifyPassword } from '../utils/password.js'
import { inTransaction } from '../utils/transaction.js'
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
} from '../validators/auth.validators.js'
import { requirePassword, toUserView } from './profile.service.js'
import {
  createAccessToken,
  createSession,
  revokeUserSessions,
  rotateSession,
} from './token.service.js'

export async function createUser(
  { password, ...details }: RegisterInput,
  roles: Role[],
  session: ClientSession,
) {
  const passwordHash = await hashPassword(password)
  const [user] = await UserModel.create([{ ...details, roles, passwordHash }], { session })
  if (!user) throw new Error('The account was not created')
  return user
}

async function signIn(user: User & { _id: { toString(): string } }) {
  const userId = user._id.toString()
  return {
    refreshToken: await createSession(userId),
    body: { user: toUserView(user), accessToken: createAccessToken(userId) },
  }
}

/** Drivers can also travel, so every new account gets a passenger profile. */
export async function register(input: RegisterInput, role: 'passenger' | 'driver') {
  const user = await inTransaction(async (session) => {
    const roles: Role[] = role === 'driver' ? ['passenger', 'driver'] : ['passenger']
    const created = await createUser(input, roles, session)
    await PassengerProfileModel.create([{ user: created._id }], { session })
    // Starts as "unverified". Only an admin can change that.
    if (role === 'driver') await DriverProfileModel.create([{ user: created._id }], { session })
    return created
  })
  return signIn(user)
}

const byIdentifier = (identifier: string) =>
  identifier.includes('@') ? { email: identifier } : { phone: identifier }

export async function findAccountId(identifier: string): Promise<string | undefined> {
  return (await UserModel.exists(byIdentifier(identifier)))?._id.toString()
}

export async function login({ identifier, password }: LoginInput) {
  const user = await UserModel.findOne(byIdentifier(identifier)).select('+passwordHash')
  const isValid = await verifyPassword(user?.passwordHash, password)
  // The same answer for an unknown account and a wrong password.
  if (!user || !isValid) throw new AppError(401, 'Those sign-in details are not correct')
  if (user.status !== 'active') throw new AppError(403, 'This account is suspended')
  return signIn(user)
}

function pinsMatch(provided: string, expected: string): boolean {
  const a = createHash('sha256').update(provided).digest()
  const b = createHash('sha256').update(expected).digest()
  return timingSafeEqual(a, b)
}

/** Verifies the server-side SUPERADMIN_PIN env var and issues a real admin session. */
export async function loginWithAdminPin(pin: string) {
  const expected = env.SUPERADMIN_PIN
  if (!expected) throw new AppError(503, 'Admin PIN sign-in is not configured on the server')
  if (!pinsMatch(pin, expected)) throw new AppError(401, 'Invalid admin PIN')

  const admin = await UserModel.findOne({ roles: 'admin', status: 'active' }).sort({ createdAt: -1 })
  if (!admin) throw new AppError(404, 'No active admin account found')
  return signIn(admin)
}

export async function refresh(refreshToken: string) {
  const { userId, token } = await rotateSession(refreshToken)
  const user = await UserModel.findById(userId)
  if (user?.status !== 'active') throw new AppError(401, 'Sign in to continue')
  return {
    refreshToken: token,
    body: { user: toUserView(user), accessToken: createAccessToken(userId) },
  }
}

/** Signs every other device out. The one that made the change stays signed in. */
export async function changePassword(
  userId: string,
  { currentPassword, newPassword }: ChangePasswordInput,
  refreshToken: string | undefined,
): Promise<void> {
  await requirePassword(userId, currentPassword)
  const passwordHash = await hashPassword(newPassword)
  await inTransaction(async (session) => {
    await UserModel.updateOne({ _id: userId }, { passwordHash }, { session })
    await revokeUserSessions(userId, { session, keepToken: refreshToken })
  })
}
