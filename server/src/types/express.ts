import type {} from 'express-serve-static-core'
import type { Role } from '../models/User.js'

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by requireAuth. */
    user?: { id: string; roles: Role[] }
  }
}
