import type { Request, Response } from 'express'
import { parseQuery } from '../middleware/validate.js'
import { listReviews } from '../services/review.service.js'
import * as rideService from '../services/ride.service.js'
import { nearbyRidesQuery, searchRidesQuery } from '../validators/booking.validators.js'

type WithId = Request<{ id: string }>

export async function searchRides(req: Request, res: Response): Promise<void> {
  res.json(await rideService.searchRides(parseQuery(searchRidesQuery, req.query)))
}

export async function listNearbyRides(req: Request, res: Response): Promise<void> {
  res.json(await rideService.listNearbyRides(parseQuery(nearbyRidesQuery, req.query).from))
}

export async function getRide(req: WithId, res: Response): Promise<void> {
  res.json(await rideService.getRide(req.params.id))
}

export async function listDriverReviews(req: WithId, res: Response): Promise<void> {
  res.json(await listReviews(req.params.id))
}
