import { Router } from 'express'
import * as notificationController from '../controllers/notification.controller.js'
import { requireAuth } from '../middleware/auth.js'
import { validateBody } from '../middleware/validate.js'
import { markReadSchema } from '../validators/booking.validators.js'

export const notificationRouter = Router()

notificationRouter.use(requireAuth)
notificationRouter.get('/', notificationController.listNotifications)
notificationRouter.post('/read', validateBody(markReadSchema), notificationController.markRead)
