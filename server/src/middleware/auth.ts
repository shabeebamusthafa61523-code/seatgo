import type { RequestHandler } from 'express'
import { env } from '../config/env.js'
import { UserModel, type Role } from '../models/User.js'
import { readAccessToken } from '../services/token.service.js'
import '../types/express.js'
import { AppError } from '../utils/AppError.js'

/**
 * Requires a valid access token. The account is read on every request, so a suspension or a role
 * change takes effect at once instead of when the token expires.
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const [scheme, token] = req.headers.authorization?.split(' ') ?? []
  if (scheme !== 'Bearer' || !token) throw new AppError(401, 'Sign in to continue')

  const { userId } = readAccessToken(token)
  const user = await UserModel.findById(userId).select('roles status').lean()
  if (!user) throw new AppError(401, 'Sign in to continue')
  if (user.status !== 'active') throw new AppError(403, 'This account is suspended')

  req.user = { id: userId, roles: user.roles }
  next()
}

/** Use after requireAuth. */
export function requireRole(role: Role): RequestHandler {
  return (req, _res, next) => {
    if (!req.user?.roles.includes(role)) {
      throw new AppError(403, 'You do not have access to this')
    }
    next()
  }
}

/** Blocks other websites from using the refresh cookie. */
export const requireTrustedOrigin: RequestHandler = (req, _res, next) => {
  const { origin } = req.headers
  if (origin && origin !== env.CLIENT_URL) throw new AppError(403, 'Origin not allowed')
  next()
}
