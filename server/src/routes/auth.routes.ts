import { Router } from 'express'
import * as authController from '../controllers/auth.controller.js'
import { requireAuth, requireTrustedOrigin } from '../middleware/auth.js'
import {
  adminPinLimiter,
  loginLimiters,
  passwordCheckLimiter,
  refreshLimiter,
  registerLimiter,
} from '../middleware/rateLimit.js'
import { validateBody } from '../middleware/validate.js'
import {
  adminPinSchema,
  changePasswordSchema,
  loginSchema,
  registerSchema,
} from '../validators/auth.validators.js'

export const authRouter = Router()

authRouter.use(requireTrustedOrigin)

const register = [registerLimiter, validateBody(registerSchema)]
authRouter.post('/register/passenger', register, authController.registerPassenger)
authRouter.post('/register/driver', register, authController.registerDriver)
// Validated first: the limiter counts by the account in the body.
authRouter.post('/login', validateBody(loginSchema), loginLimiters, authController.login)
authRouter.post(
  '/admin-pin',
  adminPinLimiter,
  validateBody(adminPinSchema),
  authController.loginWithAdminPin,
)
authRouter.post('/refresh', refreshLimiter, authController.refresh)
authRouter.post('/logout', authController.logout)
// Here rather than under /users, because the refresh cookie is sent only to /auth.
authRouter.post(
  '/password',
  requireAuth,
  validateBody(changePasswordSchema),
  passwordCheckLimiter,
  authController.changePassword,
)
