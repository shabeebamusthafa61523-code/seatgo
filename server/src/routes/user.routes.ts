import { Router } from 'express'
import * as profileController from '../controllers/profile.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validateBody } from '../middleware/validate.js'
import { updatePassengerSchema, updateUserSchema } from '../validators/profile.validators.js'

export const userRouter = Router()

userRouter.use(requireAuth)
userRouter.get('/me', profileController.getMe)
userRouter.patch('/me', validateBody(updateUserSchema), profileController.updateMe)

userRouter.use('/me', requireRole('passenger'))
userRouter.get('/me/passenger', profileController.getPassenger)
userRouter.patch(
  '/me/passenger',
  validateBody(updatePassengerSchema),
  profileController.updatePassenger,
)
userRouter.post('/me/driver', profileController.becomeDriver)
