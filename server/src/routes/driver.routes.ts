import { Router } from 'express'
import * as driverController from '../controllers/driver.controller.js'
import * as profileController from '../controllers/profile.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validateBody, validateParams } from '../middleware/validate.js'
import { bookingParams, idParams } from '../validators/common.js'
import {
  documentSchema,
  publishRideSchema,
  vehicleSchema,
} from '../validators/driver.validators.js'
import { updateDriverSchema } from '../validators/profile.validators.js'

/** The signed-in driver's own data. */
export const driverRouter = Router()

driverRouter.use(requireAuth, requireRole('driver'))

driverRouter.get('/profile', profileController.getDriver)
driverRouter.patch('/profile', validateBody(updateDriverSchema), profileController.updateDriver)

driverRouter.get('/vehicles', driverController.listVehicles)
driverRouter.post('/vehicles', validateBody(vehicleSchema), driverController.addVehicle)
driverRouter.put(
  '/vehicles/:id',
  validateParams(idParams),
  validateBody(vehicleSchema),
  driverController.updateVehicle,
)

driverRouter.delete('/vehicles/:id', validateParams(idParams), driverController.deleteVehicle)

driverRouter.get('/documents', driverController.listDocuments)
driverRouter.post('/documents', validateBody(documentSchema), driverController.submitDocument)
driverRouter.get(
  '/documents/:id/download',
  validateParams(idParams),
  driverController.getDocumentDownloadUrl,
)
driverRouter.post('/verification', driverController.requestVerification)

driverRouter.get('/rides', driverController.listRides)
driverRouter.post('/rides', validateBody(publishRideSchema), driverController.publishRide)
driverRouter.get('/rides/:id', validateParams(idParams), driverController.getRide)
driverRouter.put(
  '/rides/:id',
  validateParams(idParams),
  validateBody(publishRideSchema),
  driverController.updateRide,
)
driverRouter.post('/rides/:id/start', validateParams(idParams), driverController.changeRide('start'))
driverRouter.post(
  '/rides/:id/complete',
  validateParams(idParams),
  driverController.changeRide('complete'),
)
driverRouter.post(
  '/rides/:id/cancel',
  validateParams(idParams),
  driverController.changeRide('cancel'),
)

driverRouter.get('/requests', driverController.listRequests)
driverRouter.post(
  '/requests/:code/accept',
  validateParams(bookingParams),
  driverController.answerRequest(true),
)
driverRouter.post(
  '/requests/:code/reject',
  validateParams(bookingParams),
  driverController.answerRequest(false),
)

driverRouter.post(
  '/requests/:code/cancel',
  validateParams(bookingParams),
  driverController.cancelAccepted,
)

driverRouter.get('/reviews', driverController.listOwnReviews)
