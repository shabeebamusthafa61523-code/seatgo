import { Router } from 'express'
import * as rideController from '../controllers/ride.controller.js'
import { validateParams } from '../middleware/validate.js'
import { idParams } from '../validators/common.js'

/** Public: anyone can look for a ride before signing in. */
export const rideRouter = Router()

rideRouter.get('/search', rideController.searchRides)
rideRouter.get('/nearby', rideController.listNearbyRides)
rideRouter.get('/:id', validateParams(idParams), rideController.getRide)

export const publicDriverRouter = Router()

publicDriverRouter.get('/:id/reviews', validateParams(idParams), rideController.listDriverReviews)
