import type { Request, Response } from 'express'
import { parseQuery } from '../middleware/validate.js'
import * as driverService from '../services/goodsDriver.service.js'
import * as providerService from '../services/goodsProvider.service.js'
import { currentUserId } from '../utils/currentUser.js'
import {
  listGoodsQuery,
  listRequestsQuery,
  type GoodsDocumentInput,
  type GoodsVehicleInput,
  type JobStatusInput,
  type ProofInput,
  type ProviderInput,
  type QuoteInput,
} from '../validators/goods.validators.js'

type WithCode = Request<{ code: string }>
type WithId = Request<{ id: string }>

export async function getProfile(req: Request, res: Response): Promise<void> {
  res.json(await providerService.getProvider(currentUserId(req)))
}

export async function register(req: Request, res: Response): Promise<void> {
  const input = req.body as ProviderInput
  res.status(201).json(await providerService.registerProvider(currentUserId(req), input))
}

export async function updateProfile(req: Request, res: Response): Promise<void> {
  res.json(await providerService.updateProvider(currentUserId(req), req.body as ProviderInput))
}

export async function setAvailability(req: Request, res: Response): Promise<void> {
  const { isAvailable } = req.body as { isAvailable: boolean }
  res.json(await providerService.setAvailability(currentUserId(req), isAvailable))
}

export async function requestVerification(req: Request, res: Response): Promise<void> {
  res.json(await providerService.requestVerification(currentUserId(req)))
}

export async function listVehicles(req: Request, res: Response): Promise<void> {
  res.json(await providerService.listGoodsVehicles(currentUserId(req)))
}

export async function addVehicle(req: Request, res: Response): Promise<void> {
  const input = req.body as GoodsVehicleInput
  res.status(201).json(await providerService.addGoodsVehicle(currentUserId(req), input))
}

export async function updateVehicle(req: WithId, res: Response): Promise<void> {
  const input = req.body as GoodsVehicleInput
  const driver = currentUserId(req as Request)
  res.json(await providerService.updateGoodsVehicle(driver, req.params.id, input))
}

export async function deleteVehicle(req: WithId, res: Response): Promise<void> {
  await providerService.deleteGoodsVehicle(currentUserId(req as Request), req.params.id)
  res.status(204).end()
}

export async function listDocuments(req: Request, res: Response): Promise<void> {
  res.json(await providerService.listGoodsDocuments(currentUserId(req)))
}

export async function submitDocument(req: Request, res: Response): Promise<void> {
  const input = req.body as GoodsDocumentInput
  res.status(201).json(await providerService.submitGoodsDocument(currentUserId(req), input))
}

export async function listRequests(req: Request, res: Response): Promise<void> {
  const query = parseQuery(listRequestsQuery, req.query)
  res.json(await driverService.listRequests(currentUserId(req), query))
}

export async function getRequest(req: WithCode, res: Response): Promise<void> {
  res.json(await driverService.getRequest(currentUserId(req as Request), req.params.code))
}

export async function acceptRequest(req: WithCode, res: Response): Promise<void> {
  const { vehicleId } = req.body as { vehicleId: string }
  const driver = currentUserId(req as Request)
  res.json(await driverService.acceptRequest(driver, req.params.code, vehicleId))
}

export async function declineRequest(req: WithCode, res: Response): Promise<void> {
  await driverService.declineRequest(currentUserId(req as Request), req.params.code)
  res.status(204).end()
}

export async function submitQuote(req: WithCode, res: Response): Promise<void> {
  const driver = currentUserId(req as Request)
  const input = req.body as QuoteInput
  res.status(201).json(await driverService.submitQuote(driver, req.params.code, input))
}

export async function withdrawQuote(req: WithCode, res: Response): Promise<void> {
  await driverService.withdrawQuote(currentUserId(req as Request), req.params.code)
  res.status(204).end()
}

export async function listJobs(req: Request, res: Response): Promise<void> {
  res.json(await driverService.listJobs(currentUserId(req), parseQuery(listGoodsQuery, req.query)))
}

export async function getJob(req: WithCode, res: Response): Promise<void> {
  res.json(await driverService.getJob(currentUserId(req as Request), req.params.code))
}

export async function setJobStatus(req: WithCode, res: Response): Promise<void> {
  const driver = currentUserId(req as Request)
  res.json(await driverService.setJobStatus(driver, req.params.code, req.body as JobStatusInput))
}

export async function cancelJob(req: WithCode, res: Response): Promise<void> {
  const { reason } = req.body as { reason: string }
  await driverService.cancelJob(currentUserId(req as Request), req.params.code, reason)
  res.status(204).end()
}

export async function addProof(req: WithCode, res: Response): Promise<void> {
  const driver = currentUserId(req as Request)
  res.json(await driverService.addProof(driver, req.params.code, req.body as ProofInput))
}

export async function getFileUrl(
  req: Request<{ code: string; fileId: string }>,
  res: Response,
): Promise<void> {
  const { code, fileId } = req.params
  res.json(await driverService.getDriverFileUrl(currentUserId(req as Request), code, fileId))
}
