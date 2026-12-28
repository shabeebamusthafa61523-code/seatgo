import { Router } from 'express'
import * as adminController from '../controllers/admin.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validateBody, validateParams } from '../middleware/validate.js'
import {
  reviewDocumentSchema,
  reviewDriverSchema,
  userStatusSchema,
} from '../validators/admin.validators.js'
import { idParams } from '../validators/common.js'

export const adminRouter = Router()

adminRouter.use(requireAuth, requireRole('admin'))

adminRouter.get('/drivers', adminController.listDrivers)
adminRouter.get('/drivers/:id', validateParams(idParams), adminController.getDriver)
adminRouter.patch(
  '/drivers/:id/verification',
  validateParams(idParams),
  validateBody(reviewDriverSchema),
  adminController.reviewDriver,
)
adminRouter.patch(
  '/documents/:id',
  validateParams(idParams),
  validateBody(reviewDocumentSchema),
  adminController.reviewDocument,
)
adminRouter.get('/users', adminController.listUsers)
adminRouter.patch(
  '/users/:id/status',
  validateParams(idParams),
  validateBody(userStatusSchema),
  adminController.setUserStatus,
)
