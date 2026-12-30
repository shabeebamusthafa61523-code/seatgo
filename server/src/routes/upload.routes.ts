import { Router, type RequestHandler } from 'express'
import * as uploadController from '../controllers/upload.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validateBody, validateParams } from '../middleware/validate.js'
import { idParams } from '../validators/common.js'
import { finalizeUploadSchema, signUploadSchema } from '../validators/upload.validators.js'

export const uploadRouter = Router()

/** Customers add photos of their goods. Everything else is uploaded by drivers. */
const requireUploader: RequestHandler = (req, res, next) => {
  const { purpose } = (req.body ?? {}) as { purpose?: unknown }
  requireRole(purpose === 'goods_photo' ? 'passenger' : 'driver')(req, res, next)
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
