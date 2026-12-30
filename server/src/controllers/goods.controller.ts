import type { Request, Response } from 'express'
import { parseQuery } from '../middleware/validate.js'
import * as bookingService from '../services/goodsBooking.service.js'
import { listCategories as findCategories } from '../services/goodsPricing.service.js'
import { currentUserId } from '../utils/currentUser.js'
import {
  listGoodsQuery,
  type ComplaintInput,
  type CreateGoodsBookingInput,
  type EstimateInput,
} from '../validators/goods.validators.js'

type WithCode = Request<{ code: string }>

export async function listCategories(_req: Request, res: Response): Promise<void> {
  res.json(await findCategories(true))
}

export async function getEstimate(req: Request, res: Response): Promise<void> {
  res.json(await bookingService.getEstimate(req.body as EstimateInput))
}

export async function createBooking(req: Request, res: Response): Promise<void> {
  const input = req.body as CreateGoodsBookingInput
  res.status(201).json(await bookingService.createGoodsBooking(currentUserId(req), input))
}

export async function listBookings(req: Request, res: Response): Promise<void> {
  const query = parseQuery(listGoodsQuery, req.query)
  res.json(await bookingService.listGoodsBookings(currentUserId(req), query))
}

export async function getBooking(req: WithCode, res: Response): Promise<void> {
  res.json(await bookingService.getGoodsBooking(currentUserId(req as Request), req.params.code))
}

export async function cancelBooking(req: WithCode, res: Response): Promise<void> {
  const { reason } = req.body as { reason?: string }
  const customer = currentUserId(req as Request)
  res.json(await bookingService.cancelGoodsBooking(customer, req.params.code, reason))
}

export async function confirmReceipt(req: WithCode, res: Response): Promise<void> {
  res.json(await bookingService.confirmReceipt(currentUserId(req as Request), req.params.code))
}

export async function getFileUrl(
  req: Request<{ code: string; fileId: string }>,
  res: Response,
): Promise<void> {
  const { code, fileId } = req.params
  res.json(await bookingService.getCustomerFileUrl(currentUserId(req as Request), code, fileId))
}

export async function listQuotes(req: WithCode, res: Response): Promise<void> {
  res.json(await bookingService.listQuotes(currentUserId(req as Request), req.params.code))
}

export async function selectQuote(
  req: Request<{ code: string; quoteId: string }>,
  res: Response,
): Promise<void> {
  const { code, quoteId } = req.params
  res.json(await bookingService.selectQuote(currentUserId(req as Request), code, quoteId))
}

export async function listComplaints(req: WithCode, res: Response): Promise<void> {
  res.json(await bookingService.listComplaints(currentUserId(req as Request), req.params.code))
}

export async function createComplaint(req: WithCode, res: Response): Promise<void> {
  const customer = currentUserId(req as Request)
  const input = req.body as ComplaintInput
  res.status(201).json(await bookingService.createComplaint(customer, req.params.code, input))
}
