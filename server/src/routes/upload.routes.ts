import { Router } from 'express'
import * as uploadController from '../controllers/upload.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validateBody, validateParams } from '../middleware/validate.js'
import { idParams } from '../validators/common.js'
import { finalizeUploadSchema, signUploadSchema } from '../validators/upload.validators.js'

export const uploadRouter = Router()

uploadRouter.use(requireAuth, requireRole('driver'))

uploadRouter.post('/sign', validateBody(signUploadSchema), uploadController.signUpload)
uploadRouter.post('/finalize', validateBody(finalizeUploadSchema), uploadController.finalizeUpload)
uploadRouter.get('/', uploadController.listFiles)
uploadRouter.get('/:id/download', validateParams(idParams), uploadController.getDownloadUrl)
uploadRouter.delete('/:id', validateParams(idParams), uploadController.deleteFile)
