import { rateLimit, type Options } from 'express-rate-limit'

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

/** Counts failed sign-ins only: by address, and by account to slow down spread-out guessing. */
export const loginLimiters = [
  createLimiter(20, { skipSuccessfulRequests: true }),
  createLimiter(10, {
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `account:${(req.body as { identifier: string }).identifier}`,
  }),
]
