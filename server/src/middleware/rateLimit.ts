import { rateLimit, type Options } from 'express-rate-limit'
import { findAccountId } from '../services/auth.service.js'
import { currentUserId } from '../utils/currentUser.js'

const WINDOW_MS = 15 * 60_000

function createLimiter(limit: number, options: Partial<Options> = {}) {
  return rateLimit({
    windowMs: WINDOW_MS,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many requests. Please wait a few minutes and try again.' },
    ...options,
  })
}

/** Counters are kept in memory. Use a shared store before running more than one server. */
export const apiLimiter = createLimiter(1500)
export const registerLimiter = createLimiter(10)
export const refreshLimiter = createLimiter(100)
export const adminPinLimiter = createLimiter(20, { skipSuccessfulRequests: true })

/** Bookings, quotes and complaints, counted by account. Use after requireAuth. */
export const goodsWriteLimiter = createLimiter(60, {
  keyGenerator: (req) => `goods:${currentUserId(req)}`,
})

/** Counts failed sign-ins only: by address, and by account to slow down spread-out guessing. */
export const loginLimiters = [
  createLimiter(20, { skipSuccessfulRequests: true }),
  createLimiter(10, {
    skipSuccessfulRequests: true,
    // Phone and email count together, or an account with both would allow twice the guesses.
    keyGenerator: async (req) => {
      const { identifier } = req.body as { identifier: string }
      return `account:${(await findAccountId(identifier)) ?? identifier}`
    },
    // The headers would show that a phone number and an email belong to the same account.
    standardHeaders: false,
  }),
]

/** Stops someone with a borrowed session from guessing the password on the profile page. */
export const passwordCheckLimiter = createLimiter(10, {
  skipSuccessfulRequests: true,
  skip: (req) => (req.body as { currentPassword?: string }).currentPassword === undefined,
  keyGenerator: (req) => `password:${currentUserId(req)}`,
})
