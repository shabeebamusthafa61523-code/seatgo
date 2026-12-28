import type { Request } from 'express'
import '../types/express.js'
import { AppError } from './AppError.js'

/** The signed-in user's ID. Use on routes behind requireAuth. */
export function currentUserId(req: Request): string {
  if (!req.user) throw new AppError(401, 'Sign in to continue')
  return req.user.id
}
