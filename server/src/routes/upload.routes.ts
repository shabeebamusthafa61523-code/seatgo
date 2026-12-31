import { Router, type RequestHandler } from 'express'
import * as uploadController from '../controllers/upload.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validateBody, validateParams } from '../middleware/validate.js'
import { idParams } from '../validators/common.js'
import { finalizeUploadSchema, signUploadSchema } from '../validators/upload.validators.js'

export const uploadRouter = Router()

const PASSENGER_UPLOAD_PURPOSES = new Set([
  'goods_photo',
  'assistance_photo',
  'assistance_document',
  'rental_vehicle_photo',
  'rental_document',
  'condition_photo',
  'damage_photo',
  'renter_identity',
])

/** Customers and multi-service providers upload under passenger. Ride/driver docs require driver. */
const requireUploader: RequestHandler = (req, res, next) => {
  const { purpose } = (req.body ?? {}) as { purpose?: unknown }
  const role =
    typeof purpose === 'string' && PASSENGER_UPLOAD_PURPOSES.has(purpose) ? 'passenger' : 'driver'
  requireRole(role)(req, res, next)
}

uploadRouter.use(requireAuth)

uploadRouter.post('/sign', requireUploader, validateBody(signUploadSchema), uploadController.signUpload)
uploadRouter.post(
  '/finalize',
  requireUploader,
  validateBody(finalizeUploadSchema),
  uploadController.finalizeUpload,
)
// Finds only the caller's own files.
uploadRouter.delete('/:id', validateParams(idParams), uploadController.deleteFile)

uploadRouter.use(requireRole('driver'))
uploadRouter.get('/', uploadController.listFiles)
uploadRouter.get('/:id/download', validateParams(idParams), uploadController.getDownloadUrl)
