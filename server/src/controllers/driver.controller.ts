import type { Request, Response } from 'express'
import * as bookingService from '../services/booking.service.js'
import { getDriverDocumentDownloadUrl } from '../services/file.service.js'
import { listReviews } from '../services/review.service.js'
import * as rideService from '../services/ride.service.js'
import * as vehicleService from '../services/vehicle.service.js'
import * as verificationService from '../services/verification.service.js'
import { currentUserId } from '../utils/currentUser.js'
import type {
  DocumentInput,
  PublishRideInput,
  VehicleInput,
} from '../validators/driver.validators.js'

type WithId = Request<{ id: string }>

export async function listVehicles(req: Request, res: Response): Promise<void> {
  res.json(await vehicleService.listVehicles(currentUserId(req)))
}

export async function addVehicle(req: Request, res: Response): Promise<void> {
  const vehicle = await vehicleService.addVehicle(currentUserId(req), req.body as VehicleInput)
  res.status(201).json(vehicle)
}

export async function updateVehicle(req: WithId, res: Response): Promise<void> {
  const input = req.body as VehicleInput
  res.json(await vehicleService.updateVehicle(currentUserId(req as Request), req.params.id, input))
}

export async function deleteVehicle(req: WithId, res: Response): Promise<void> {
  await vehicleService.deleteVehicle(currentUserId(req as Request), req.params.id)
  res.status(204).end()
}

export async function listDocuments(req: Request, res: Response): Promise<void> {
  res.json(await verificationService.listDocuments(currentUserId(req)))
}

export async function submitDocument(req: Request, res: Response): Promise<void> {
  const input = req.body as DocumentInput
  res.status(201).json(await verificationService.submitDocument(currentUserId(req), input))
}

export async function getDocumentDownloadUrl(req: WithId, res: Response): Promise<void> {
  res.json(await getDriverDocumentDownloadUrl(currentUserId(req as Request), req.params.id))
}

export async function requestVerification(req: Request, res: Response): Promise<void> {
  res.json(await verificationService.requestVerification(currentUserId(req)))
}

export async function listRides(req: Request, res: Response): Promise<void> {
  res.json(await rideService.listOwnRides(currentUserId(req)))
}

export async function getRide(req: WithId, res: Response): Promise<void> {
  res.json(await rideService.getOwnRide(currentUserId(req as Request), req.params.id))
}

export async function publishRide(req: Request, res: Response): Promise<void> {
  const ride = await rideService.publishRide(currentUserId(req), req.body as PublishRideInput)
  res.status(201).json(ride)
}

export async function updateRide(req: WithId, res: Response): Promise<void> {
  const input = req.body as PublishRideInput
  res.json(await rideService.updateRide(currentUserId(req as Request), req.params.id, input))
}

export function changeRide(action: rideService.RideAction) {
  return async (req: WithId, res: Response): Promise<void> => {
    res.json(await rideService.changeRide(currentUserId(req as Request), req.params.id, action))
  }
}

export async function listRequests(req: Request, res: Response): Promise<void> {
  res.json(await bookingService.listRequests(currentUserId(req)))
}

export function answerRequest(accept: boolean) {
  return async (req: Request<{ code: string }>, res: Response): Promise<void> => {
    const driver = currentUserId(req as Request)
    res.json(await bookingService.answerRequest(driver, req.params.code, accept))
  }
}

export async function cancelAccepted(req: Request<{ code: string }>, res: Response): Promise<void> {
  res.json(await bookingService.cancelAccepted(currentUserId(req as Request), req.params.code))
}

export async function listOwnReviews(req: Request, res: Response): Promise<void> {
  res.json(await listReviews(currentUserId(req)))
}
