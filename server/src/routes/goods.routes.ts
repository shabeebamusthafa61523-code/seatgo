import { Router } from 'express'
import * as adminController from '../controllers/goodsAdmin.controller.js'
import * as customerController from '../controllers/goods.controller.js'
import * as driverController from '../controllers/goodsDriver.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { goodsWriteLimiter } from '../middleware/rateLimit.js'
import { requireServiceEnabled } from '../middleware/serviceStatus.js'
import { validateBody, validateParams } from '../middleware/validate.js'
import { idParams } from '../validators/common.js'
import * as schemas from '../validators/goods.validators.js'

const booking = validateParams(schemas.goodsBookingParams)
const file = validateParams(schemas.goodsFileParams)
const id = validateParams(idParams)

/** Customers: anyone with the passenger role, which drivers have too. */
export const goodsRouter = Router()

goodsRouter.use(requireAuth, requireRole('passenger'))
goodsRouter.get('/categories', customerController.listCategories)
goodsRouter.post('/estimate', validateBody(schemas.estimateSchema), customerController.getEstimate)

goodsRouter.get('/bookings', customerController.listBookings)
goodsRouter.post(
  '/bookings',
  requireServiceEnabled('goods'),
  goodsWriteLimiter,
  validateBody(schemas.createGoodsBookingSchema),
  customerController.createBooking,
)
goodsRouter.get('/bookings/:code', booking, customerController.getBooking)
goodsRouter.get('/bookings/:code/files/:fileId', file, customerController.getFileUrl)
goodsRouter.post(
  '/bookings/:code/cancel',
  booking,
  validateBody(schemas.optionalReasonSchema),
  customerController.cancelBooking,
)
goodsRouter.post('/bookings/:code/confirm-receipt', booking, customerController.confirmReceipt)
goodsRouter.get('/bookings/:code/quotes', booking, customerController.listQuotes)
goodsRouter.post(
  '/bookings/:code/quotes/:quoteId/select',
  validateParams(schemas.goodsQuoteParams),
  customerController.selectQuote,
)
goodsRouter.get('/bookings/:code/complaints', booking, customerController.listComplaints)
goodsRouter.post(
  '/bookings/:code/complaints',
  goodsWriteLimiter,
  booking,
  validateBody(schemas.complaintSchema),
  customerController.createComplaint,
)

/** The signed-in driver's goods transport side. */
export const goodsDriverRouter = Router()

goodsDriverRouter.use(requireAuth, requireRole('driver'))
goodsDriverRouter.get('/profile', driverController.getProfile)
goodsDriverRouter.post('/profile', validateBody(schemas.providerSchema), driverController.register)
goodsDriverRouter.patch(
  '/profile',
  validateBody(schemas.providerSchema),
  driverController.updateProfile,
)
goodsDriverRouter.put(
  '/availability',
  validateBody(schemas.availabilitySchema),
  driverController.setAvailability,
)
goodsDriverRouter.post('/verification', driverController.requestVerification)

goodsDriverRouter.get('/vehicles', driverController.listVehicles)
goodsDriverRouter.post(
  '/vehicles',
  validateBody(schemas.goodsVehicleSchema),
  driverController.addVehicle,
)
goodsDriverRouter.put(
  '/vehicles/:id',
  id,
  validateBody(schemas.goodsVehicleSchema),
  driverController.updateVehicle,
)
goodsDriverRouter.delete('/vehicles/:id', id, driverController.deleteVehicle)

// Downloads use /driver/documents/:id/download, which already checks the owner.
goodsDriverRouter.get('/documents', driverController.listDocuments)
goodsDriverRouter.post(
  '/documents',
  validateBody(schemas.goodsDocumentSchema),
  driverController.submitDocument,
)

goodsDriverRouter.get('/requests', driverController.listRequests)
goodsDriverRouter.get('/requests/:code', booking, driverController.getRequest)
goodsDriverRouter.post(
  '/requests/:code/accept',
  booking,
  validateBody(schemas.acceptSchema),
  driverController.acceptRequest,
)
goodsDriverRouter.post('/requests/:code/decline', booking, driverController.declineRequest)
goodsDriverRouter.post(
  '/requests/:code/quote',
  goodsWriteLimiter,
  booking,
  validateBody(schemas.quoteSchema),
  driverController.submitQuote,
)
goodsDriverRouter.delete('/requests/:code/quote', booking, driverController.withdrawQuote)

goodsDriverRouter.get('/jobs', driverController.listJobs)
goodsDriverRouter.get('/jobs/:code', booking, driverController.getJob)
goodsDriverRouter.post(
  '/jobs/:code/status',
  booking,
  validateBody(schemas.jobStatusSchema),
  driverController.setJobStatus,
)
goodsDriverRouter.post(
  '/jobs/:code/proof',
  booking,
  validateBody(schemas.proofSchema),
  driverController.addProof,
)
goodsDriverRouter.post(
  '/jobs/:code/cancel',
  booking,
  validateBody(schemas.reasonSchema),
  driverController.cancelJob,
)
goodsDriverRouter.get('/files/:code/:fileId', file, driverController.getFileUrl)

/** Documents are opened and reviewed at /admin/documents/:id, like those of taxi drivers. */
export const goodsAdminRouter = Router()

goodsAdminRouter.use(requireAuth, requireRole('admin'))
goodsAdminRouter.get('/stats', adminController.getStats)
goodsAdminRouter.get('/audit', adminController.listAuditLog)

goodsAdminRouter.get('/categories', adminController.listCategories)
goodsAdminRouter.post(
  '/categories',
  validateBody(schemas.createCategorySchema),
  adminController.createCategory,
)
goodsAdminRouter.patch(
  '/categories/:key',
  validateParams(schemas.categoryParams),
  validateBody(schemas.updateCategorySchema),
  adminController.updateCategory,
)

goodsAdminRouter.get('/bookings', adminController.listBookings)
goodsAdminRouter.get('/bookings/:code', booking, adminController.getBooking)
goodsAdminRouter.get('/bookings/:code/files/:fileId', file, adminController.getFileUrl)
goodsAdminRouter.post(
  '/bookings/:code/cancel',
  booking,
  validateBody(schemas.reasonSchema),
  adminController.cancelBooking,
)
goodsAdminRouter.post(
  '/bookings/:code/deliver',
  booking,
  validateBody(schemas.reasonSchema),
  adminController.deliverBooking,
)
goodsAdminRouter.post(
  '/bookings/:code/complete',
  booking,
  validateBody(schemas.reasonSchema),
  adminController.completeBooking,
)

goodsAdminRouter.get('/providers', adminController.listProviders)
goodsAdminRouter.get('/providers/:id', id, adminController.getProvider)
goodsAdminRouter.patch(
  '/providers/:id/verification',
  id,
  validateBody(schemas.reviewProviderSchema),
  adminController.reviewProvider,
)
goodsAdminRouter.patch(
  '/providers/:id/suspension',
  id,
  validateBody(schemas.suspendProviderSchema),
  adminController.suspendProvider,
)

goodsAdminRouter.get('/vehicles', adminController.listVehicles)
goodsAdminRouter.patch(
  '/vehicles/:id',
  id,
  validateBody(schemas.reviewGoodsVehicleSchema),
  adminController.reviewVehicle,
)

goodsAdminRouter.get('/complaints', adminController.listComplaints)
goodsAdminRouter.patch(
  '/complaints/:id',
  id,
  validateBody(schemas.updateComplaintSchema),
  adminController.updateComplaint,
)
