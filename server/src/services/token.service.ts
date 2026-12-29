import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import jwt from 'jsonwebtoken'
import type { ClientSession } from 'mongoose'
import { env } from '../config/env.js'
import { SessionModel } from '../models/Session.js'
import { AppError } from '../utils/AppError.js'
import { addDays } from '../utils/time.js'

const JWT_OPTIONS = { issuer: 'seatgo-api', audience: 'seatgo-client' } as const
/** Two tabs may refresh at once. Within this time the older token is refused but not punished. */
const ROTATION_GRACE_MS = 10_000

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

function isSameHash(a: string | undefined, b: string): boolean {
  return a !== undefined && timingSafeEqual(Buffer.from(a), Buffer.from(b))
}

export function createAccessToken(userId: string): string {
  return jwt.sign({}, env.JWT_ACCESS_SECRET, {
    ...JWT_OPTIONS,
    algorithm: 'HS256',
    subject: userId,
    expiresIn: env.ACCESS_TOKEN_MINUTES * 60,
  })
}

/** Returns the user ID and expiry, or throws a 401. */
export function readAccessToken(token: string): { userId: string; expiresAt: Date } {
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      ...JWT_OPTIONS,
      algorithms: ['HS256'],
    })
    if (typeof payload === 'string' || !payload.sub || !payload.exp) throw new Error('Bad payload')
    return { userId: payload.sub, expiresAt: new Date(payload.exp * 1000) }
  } catch {
    throw new AppError(401, 'Your session has expired. Sign in again.')
  }
}

/** Refresh tokens are "<session ID>.<random secret>". */
function issue(sessionId: string) {
  const token = `${sessionId}.${randomBytes(32).toString('base64url')}`
  return {
    token,
    fields: {
      tokenHash: hashToken(token),
      rotatedAt: new Date(),
      expiresAt: addDays(new Date(), env.REFRESH_TOKEN_DAYS),
    },
  }
}

export async function createSession(userId: string): Promise<string> {
  const sessionId = randomUUID()
  const { token, fields } = issue(sessionId)
  await SessionModel.create({ _id: sessionId, user: userId, ...fields })
  return token
}

/** Swaps a refresh token for a new one. Reusing an old token ends the whole session. */
export async function rotateSession(token: string): Promise<{ userId: string; token: string }> {
  const [sessionId = ''] = token.split('.')
  const tokenHash = hashToken(token)
  const next = issue(sessionId)

  const session = await SessionModel.findOneAndUpdate(
    { _id: sessionId, tokenHash, revokedAt: null, expiresAt: { $gt: new Date() } },
    { ...next.fields, previousTokenHash: tokenHash },
  )
  if (session) return { userId: session.user.toString(), token: next.token }

  const current = await SessionModel.findOne({ _id: sessionId, revokedAt: null })
  if (current && !isSameHash(current.tokenHash, tokenHash)) {
    const isRecent = Date.now() - current.rotatedAt.getTime() < ROTATION_GRACE_MS
    if (isRecent && isSameHash(current.previousTokenHash, tokenHash)) {
      throw new AppError(409, 'Your session was just refreshed. Try again.')
    }
    // An old token came back, so a copy may have been stolen.
    await revokeSession(sessionId)
  }
  throw new AppError(401, 'Your session has expired. Sign in again.')
}

export async function revokeSessionByToken(token: string): Promise<void> {
  const [sessionId] = token.split('.')
  await SessionModel.updateOne(
    { _id: sessionId, tokenHash: hashToken(token), revokedAt: null },
    { revokedAt: new Date() },
  )
}

async function revokeSession(sessionId: string): Promise<void> {
  await SessionModel.updateOne({ _id: sessionId }, { revokedAt: new Date() })
}

/** Ends every session of a user, except the one a refresh token belongs to when it is given. */
export async function revokeUserSessions(
  userId: string,
  { session, keepToken = '' }: { session?: ClientSession; keepToken?: string } = {},
): Promise<void> {
  const [keepId = ''] = keepToken.split('.')
  const keep = { _id: keepId, tokenHash: hashToken(keepToken) }
  await SessionModel.updateMany(
    { user: userId, revokedAt: null, $nor: [keep] },
    { revokedAt: new Date() },
    { session },
  )
}
