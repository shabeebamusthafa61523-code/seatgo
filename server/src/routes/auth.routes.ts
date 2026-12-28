import { Router } from 'express'
import * as authController from '../controllers/auth.controller.js'
import { requireTrustedOrigin } from '../middleware/auth.js'
import { loginLimiters, refreshLimiter, registerLimiter } from '../middleware/rateLimit.js'
import { validateBody } from '../middleware/validate.js'
import { loginSchema, registerSchema } from '../validators/auth.validators.js'

export const authRouter = Router()

authRouter.use(requireTrustedOrigin)

const register = [registerLimiter, validateBody(registerSchema)]
authRouter.post('/register/passenger', register, authController.registerPassenger)
authRouter.post('/register/driver', register, authController.registerDriver)
// Validated first: the limiter counts by the account in the body.
authRouter.post('/login', validateBody(loginSchema), loginLimiters, authController.login)
authRouter.post('/refresh', refreshLimiter, authController.refresh)
authRouter.post('/logout', authController.logout)
