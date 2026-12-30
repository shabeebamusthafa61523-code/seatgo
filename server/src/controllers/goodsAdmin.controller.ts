import type { Request, Response } from 'express'
import { parseQuery } from '../middleware/validate.js'
import { listAudit } from '../services/audit.service.js'
import * as goodsAdmin from '../services/goodsAdmin.service.js'
import * as pricingService from '../services/goodsPricing.service.js'
import { currentUserId } from '../utils/currentUser.js'
import { pageQuery } from '../validators/common.js'
import {
  adminBookingsQuery,
  adminComplaintsQuery,
  adminProvidersQuery,
  adminVehiclesQuery,
  type CreateCategoryInput,
  type ReviewGoodsVehicleInput,
  type ReviewProviderInput,
  type SuspendProviderInput,
  type UpdateCategoryInput,
  type UpdateComplaintInput,
} from '../validators/goods.validators.js'

type WithCode = Request<{ code: string }>
type WithId = Request<{ id: string }>

export async function getStats(_req: Request, res: Response): Promise<void> {
  res.json(await goodsAdmin.getGoodsStats())
}

export async function listAuditLog(req: Request, res: Response): Promise<void> {
  res.json(await listAudit(parseQuery(pageQuery, req.query), 'goods'))
}

export async function listCategories(_req: Request, res: Response): Promise<void> {
  res.json(await pricingService.listCategories(false))
}

export async function createCategory(req: Request, res: Response): Promise<void> {
  const input = req.body as CreateCategoryInput
  res.status(201).json(await pricingService.createCategory(currentUserId(req), input))
}

export async function updateCategory(req: Request<{ key: string }>, res: Response): Promise<void> {
  const adminId = currentUserId(req as Request)
  const input = req.body as UpdateCategoryInput
  res.json(await pricingService.updateCategory(adminId, req.params.key, input))
}

export async function listBookings(req: Request, res: Response): Promise<void> {
  res.json(await goodsAdmin.listGoodsBookings(parseQuery(adminBookingsQuery, req.query)))
}

export async function getBooking(req: WithCode, res: Response): Promise<void> {
  res.json(await goodsAdmin.getGoodsBooking(req.params.code))
}

export async function cancelBooking(req: WithCode, res: Response): Promise<void> {
  const { reason } = req.body as { reason: string }
  const adminId = currentUserId(req as Request)
  res.json(await goodsAdmin.cancelGoodsBooking(adminId, req.params.code, reason))
}

export async function deliverBooking(req: WithCode, res: Response): Promise<void> {
  const { reason } = req.body as { reason: string }
  const adminId = currentUserId(req as Request)
  res.json(await goodsAdmin.deliverGoodsBooking(adminId, req.params.code, reason))
}

export async function completeBooking(req: WithCode, res: Response): Promise<void> {
  const { reason } = req.body as { reason: string }
  const adminId = currentUserId(req as Request)
  res.json(await goodsAdmin.completeGoodsBooking(adminId, req.params.code, reason))
}

export async function getFileUrl(
  req: Request<{ code: string; fileId: string }>,
  res: Response,
): Promise<void> {
  const { code, fileId } = req.params
  res.json(await goodsAdmin.getFileUrl(currentUserId(req as Request), code, fileId))
}

export async function listProviders(req: Request, res: Response): Promise<void> {
  res.json(await goodsAdmin.listProviders(parseQuery(adminProvidersQuery, req.query)))
}

export async function getProvider(req: WithId, res: Response): Promise<void> {
  res.json(await goodsAdmin.getProviderForReview(req.params.id))
}

export async function reviewProvider(req: WithId, res: Response): Promise<void> {
  const adminId = currentUserId(req as Request)
  const input = req.body as ReviewProviderInput
  res.json(await goodsAdmin.reviewProvider(adminId, req.params.id, input))
}

export async function suspendProvider(req: WithId, res: Response): Promise<void> {
  const adminId = currentUserId(req as Request)
  const input = req.body as SuspendProviderInput
  res.json(await goodsAdmin.suspendProvider(adminId, req.params.id, input))
}

export async function listVehicles(req: Request, res: Response): Promise<void> {
  res.json(await goodsAdmin.listVehiclesForReview(parseQuery(adminVehiclesQuery, req.query)))
}

export async function reviewVehicle(req: WithId, res: Response): Promise<void> {
  const adminId = currentUserId(req as Request)
  const input = req.body as ReviewGoodsVehicleInput
  res.json(await goodsAdmin.reviewGoodsVehicle(adminId, req.params.id, input))
}

export async function listComplaints(req: Request, res: Response): Promise<void> {
  res.json(await goodsAdmin.listComplaints(parseQuery(adminComplaintsQuery, req.query)))
}

export async function updateComplaint(req: WithId, res: Response): Promise<void> {
  const adminId = currentUserId(req as Request)
  const input = req.body as UpdateComplaintInput
  res.json(await goodsAdmin.updateComplaint(adminId, req.params.id, input))
}
