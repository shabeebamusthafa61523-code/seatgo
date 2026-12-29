import type { CookieOptions, Request, Response } from 'express'
import { env } from '../config/env.js'
import * as authService from '../services/auth.service.js'
import { revokeSessionByToken } from '../services/token.service.js'
import { AppError } from '../utils/AppError.js'
import { currentUserId } from '../utils/currentUser.js'
import type {
  AdminPinInput,
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
} from '../validators/auth.validators.js'

const REFRESH_COOKIE = 'seatgo_refresh'

const COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: env.COOKIE_SAME_SITE,
  // Sent only to the endpoints that need it.
  path: '/api/auth',
}

type SignedIn = Awaited<ReturnType<typeof authService.login>>

function sendSession(res: Response, status: number, { refreshToken, body }: SignedIn): void {
  res
    .status(status)
    .cookie(REFRESH_COOKIE, refreshToken, {
      ...COOKIE_OPTIONS,
      maxAge: env.REFRESH_TOKEN_DAYS * 86_400_000,
    })
    .set('Cache-Control', 'no-store')
    .json(body)
}

function readRefreshToken(req: Request): string | undefined {
  const token: unknown = (req.cookies as Record<string, unknown>)[REFRESH_COOKIE]
  return typeof token === 'string' ? token : undefined
}

export async function registerPassenger(req: Request, res: Response): Promise<void> {
  sendSession(res, 201, await authService.register(req.body as RegisterInput, 'passenger'))
}

export async function registerDriver(req: Request, res: Response): Promise<void> {
  sendSession(res, 201, await authService.register(req.body as RegisterInput, 'driver'))
}

export async function login(req: Request, res: Response): Promise<void> {
  sendSession(res, 200, await authService.login(req.body as LoginInput))
}

export async function loginWithAdminPin(req: Request, res: Response): Promise<void> {
  sendSession(res, 200, await authService.loginWithAdminPin((req.body as AdminPinInput).pin))
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const token = readRefreshToken(req)
  if (!token) throw new AppError(401, 'Sign in to continue')
  sendSession(res, 200, await authService.refresh(token))
}

export async function changePassword(req: Request, res: Response): Promise<void> {
  const input = req.body as ChangePasswordInput
  await authService.changePassword(currentUserId(req), input, readRefreshToken(req))
  res.status(204).end()
}

export async function logout(req: Request, res: Response): Promise<void> {
  const token = readRefreshToken(req)
  if (token) await revokeSessionByToken(token)
  res.clearCookie(REFRESH_COOKIE, COOKIE_OPTIONS).status(204).end()
}
