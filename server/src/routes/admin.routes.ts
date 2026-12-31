import { Router } from 'express'
import * as adminController from '../controllers/admin.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validateBody, validateParams } from '../middleware/validate.js'
import {
  cancelRideSchema,
  platformSettingsSchema,
  reviewDocumentSchema,
  reviewDriverSchema,
  userStatusSchema,
} from '../validators/admin.validators.js'
import { bookingParams, idParams } from '../validators/common.js'

export const adminRouter = Router()

adminRouter.use(requireAuth, requireRole('admin'))

adminRouter.get('/stats', adminController.getStats)
adminRouter.get('/audit', adminController.listAuditLog)
adminRouter.get('/settings', adminController.getSettings)
adminRouter.patch('/settings', validateBody(platformSettingsSchema), adminController.updateSettings)

adminRouter.get('/drivers', adminController.listDrivers)
adminRouter.get('/drivers/:id', validateParams(idParams), adminController.getDriver)
adminRouter.patch(
  '/drivers/:id/verification',
  validateParams(idParams),
  validateBody(reviewDriverSchema),
  adminController.reviewDriver,
)
adminRouter.post('/documents/purge-expired', adminController.purgeExpiredDocuments)
adminRouter.get(
  '/documents/:id/download',
  validateParams(idParams),
  adminController.getDocumentDownloadUrl,
)
adminRouter.patch(
  '/documents/:id',
  validateParams(idParams),
  validateBody(reviewDocumentSchema),
  adminController.reviewDocument,
)

adminRouter.get('/users', adminController.listUsers)
adminRouter.get('/users/:id', validateParams(idParams), adminController.getUser)
adminRouter.patch(
  '/users/:id/status',
  validateParams(idParams),
  validateBody(userStatusSchema),
  adminController.setUserStatus,
)

adminRouter.get('/rides', adminController.listRides)
adminRouter.get('/rides/:id', validateParams(idParams), adminController.getRide)
adminRouter.post(
  '/rides/:id/cancel',
  validateParams(idParams),
  validateBody(cancelRideSchema),
  adminController.cancelRide,
)

adminRouter.get('/bookings', adminController.listBookings)
adminRouter.get('/bookings/:code', validateParams(bookingParams), adminController.getBooking)
