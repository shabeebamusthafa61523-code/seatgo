import type { Request, Response } from 'express'
import * as adminService from '../services/rentalAdmin.service.js'
import * as customerService from '../services/rentalCustomer.service.js'
import * as operatorService from '../services/rentalOperator.service.js'
import { currentUserId } from '../utils/currentUser.js'

function pageParams(req: Request) {
  return {
    page: Math.max(1, Number(req.query.page) || 1),
    limit: Math.min(100, Math.max(1, Number(req.query.limit) || 20)),
  }
}

// ---------- Customer ----------
export async function listCategories(_req: Request, res: Response) {
  res.json(await customerService.listCategories())
}
export async function search(req: Request, res: Response) {
  const { page, limit } = pageParams(req)
  res.json(
    await customerService.searchVehicles({
      pickup: typeof req.query.pickup === 'string' ? req.query.pickup : undefined,
      startsAt: req.query.startsAt ? Number(req.query.startsAt) : undefined,
      endsAt: req.query.endsAt ? Number(req.query.endsAt) : undefined,
      passengers: req.query.passengers ? Number(req.query.passengers) : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
      transmission: typeof req.query.transmission === 'string' ? req.query.transmission : undefined,
      hasAc: req.query.hasAc === 'true' ? true : req.query.hasAc === 'false' ? false : undefined,
      onlyAvailable: req.query.onlyAvailable === 'true',
      page,
      limit,
    }),
  )
}
export async function getVehicle(req: Request<{ id: string }>, res: Response) {
  res.json(
    await customerService.getVehicleDetails(req.params.id, {
      startsAt: req.query.startsAt ? Number(req.query.startsAt) : undefined,
      endsAt: req.query.endsAt ? Number(req.query.endsAt) : undefined,
    }),
  )
}
export async function quote(req: Request, res: Response) {
  res.json(await customerService.getQuote(req.body))
}
export async function createBooking(req: Request, res: Response) {
  res.status(201).json(await customerService.createBooking(currentUserId(req), req.body))
}
export async function listCustomerBookings(req: Request, res: Response) {
  const { page, limit } = pageParams(req)
  const group = typeof req.query.status === 'string' ? req.query.status : undefined
  res.json(await customerService.listCustomerBookings(currentUserId(req), page, limit, group))
}
export async function getCustomerBooking(req: Request<{ code: string }>, res: Response) {
  res.json(await customerService.getCustomerBooking(currentUserId(req), req.params.code))
}
export async function startPayment(_req: Request, _res: Response) {
  await customerService.startPayment()
}
export async function cancelBooking(req: Request<{ code: string }>, res: Response) {
  res.json(
    await customerService.cancelBooking(currentUserId(req), req.params.code, req.body?.reason),
  )
}
export async function checkExtension(req: Request<{ code: string }>, res: Response) {
  res.json(
    await customerService.checkExtension(currentUserId(req), req.params.code, req.body.endsAt),
  )
}
export async function requestExtension(req: Request<{ code: string }>, res: Response) {
  res.json(
    await customerService.requestExtension(currentUserId(req), req.params.code, req.body.endsAt),
  )
}
export async function answerCondition(
  req: Request<{ code: string; stage: 'pickup' | 'return' }>,
  res: Response,
) {
  res.json(
    await customerService.answerCondition(
      currentUserId(req),
      req.params.code,
      req.params.stage,
      req.body,
    ),
  )
}
export async function answerClaim(
  req: Request<{ code: string; id: string }>,
  res: Response,
) {
  res.json(
    await customerService.answerClaim(
      currentUserId(req),
      req.params.code,
      req.params.id,
      req.body,
    ),
  )
}
export async function reviewOperator(req: Request<{ code: string }>, res: Response) {
  res.json(await customerService.reviewOperator(currentUserId(req), req.params.code, req.body))
}
export async function reviewVehicle(req: Request<{ code: string }>, res: Response) {
  res.json(await customerService.reviewVehicle(currentUserId(req), req.params.code, req.body))
}
export async function createComplaint(req: Request<{ code: string }>, res: Response) {
  res
    .status(201)
    .json(await customerService.createComplaint(currentUserId(req), req.params.code, req.body))
}
export async function getCustomerFileUrl(
  req: Request<{ code: string; id: string }>,
  res: Response,
) {
  res.json(
    await customerService.getBookingFileUrl(currentUserId(req), req.params.code, req.params.id),
  )
}
export async function getRenterVerification(req: Request, res: Response) {
  res.json(await customerService.getRenterVerification(currentUserId(req)))
}
export async function saveRenterIdentity(req: Request, res: Response) {
  res.json(await customerService.saveRenterIdentity(currentUserId(req), req.body))
}
export async function uploadRenterDocument(req: Request, res: Response) {
  res.status(201).json(await customerService.uploadRenterDocument(currentUserId(req), req.body))
}
export async function submitRenterVerification(req: Request, res: Response) {
  res.json(await customerService.submitRenterVerification(currentUserId(req)))
}
export async function getRenterDocUrl(req: Request<{ id: string }>, res: Response) {
  res.json(await customerService.getRenterDocUrl(currentUserId(req), req.params.id))
}

// ---------- Operator ----------
export async function getOperatorProfile(req: Request, res: Response) {
  res.json(await operatorService.getOwnProfile(currentUserId(req)))
}
export async function registerOperator(req: Request, res: Response) {
  res.status(201).json(await operatorService.registerOperator(currentUserId(req), req.body))
}
export async function updateOperator(req: Request, res: Response) {
  res.json(await operatorService.updateOperator(currentUserId(req), req.body))
}
export async function uploadOperatorDoc(req: Request, res: Response) {
  res.status(201).json(await operatorService.uploadDocument(currentUserId(req), req.body))
}
export async function getOperatorDocUrl(req: Request<{ id: string }>, res: Response) {
  res.json(await operatorService.getOwnDocumentUrl(currentUserId(req), req.params.id))
}
export async function submitOperatorVerification(req: Request, res: Response) {
  res.json(await operatorService.submitVerification(currentUserId(req)))
}
export async function listOperatorVehicles(req: Request, res: Response) {
  res.json(await operatorService.listVehicles(currentUserId(req)))
}
export async function createOperatorVehicle(req: Request, res: Response) {
  res.status(201).json(await operatorService.createVehicle(currentUserId(req), req.body))
}
export async function updateOperatorVehicle(req: Request<{ id: string }>, res: Response) {
  res.json(await operatorService.updateVehicle(currentUserId(req), req.params.id, req.body))
}
export async function submitOperatorVehicle(req: Request<{ id: string }>, res: Response) {
  res.json(await operatorService.submitVehicle(currentUserId(req), req.params.id))
}
export async function pauseOperatorVehicle(req: Request<{ id: string }>, res: Response) {
  res.json(
    await operatorService.setVehiclePause(currentUserId(req), req.params.id, req.body.isPaused),
  )
}
export async function uploadVehicleDoc(req: Request<{ id: string }>, res: Response) {
  res
    .status(201)
    .json(await operatorService.uploadDocument(currentUserId(req), req.body, req.params.id))
}
export async function getVehicleRates(req: Request<{ id: string }>, res: Response) {
  res.json(await operatorService.getVehicleRates(currentUserId(req), req.params.id))
}
export async function setVehicleRates(req: Request<{ id: string }>, res: Response) {
  res.json(await operatorService.setVehicleRates(currentUserId(req), req.params.id, req.body))
}
export async function listBlocks(req: Request<{ id: string }>, res: Response) {
  const from = Number(req.query.from) || Date.now()
  const to = Number(req.query.to) || Date.now() + 30 * 24 * 3_600_000
  res.json(await operatorService.listBlocks(currentUserId(req), req.params.id, from, to))
}
export async function createBlock(req: Request<{ id: string }>, res: Response) {
  res
    .status(201)
    .json(await operatorService.createBlock(currentUserId(req), req.params.id, req.body))
}
export async function deleteBlock(
  req: Request<{ id: string; blockId: string }>,
  res: Response,
) {
  await operatorService.deleteBlock(currentUserId(req), req.params.id, req.params.blockId)
  res.status(204).end()
}
export async function listOperatorBookings(req: Request, res: Response) {
  const { page, limit } = pageParams(req)
  const group = typeof req.query.status === 'string' ? req.query.status : undefined
  res.json(await operatorService.listBookings(currentUserId(req), page, limit, group))
}
export async function getOperatorBooking(req: Request<{ code: string }>, res: Response) {
  res.json(await operatorService.getBooking(currentUserId(req), req.params.code))
}
export async function approveBooking(req: Request<{ code: string }>, res: Response) {
  res.json(await operatorService.approveBooking(currentUserId(req), req.params.code, req.body))
}
export async function declineBooking(req: Request<{ code: string }>, res: Response) {
  res.json(
    await operatorService.declineBooking(currentUserId(req), req.params.code, req.body.reason),
  )
}
export async function operatorCancelBooking(req: Request<{ code: string }>, res: Response) {
  res.json(
    await operatorService.cancelBooking(currentUserId(req), req.params.code, req.body.reason),
  )
}
export async function recordCondition(
  req: Request<{ code: string; stage: 'pickup' | 'return' }>,
  res: Response,
) {
  res.json(
    await operatorService.recordCondition(
      currentUserId(req),
      req.params.code,
      req.params.stage,
      req.body,
    ),
  )
}
export async function advanceStatus(req: Request<{ code: string }>, res: Response) {
  res.json(
    await operatorService.advanceStatus(currentUserId(req), req.params.code, req.body.status),
  )
}
export async function submitClaim(req: Request<{ code: string }>, res: Response) {
  res.json(await operatorService.submitClaim(currentUserId(req), req.params.code, req.body))
}
export async function answerExtension(
  req: Request<{ code: string; id: string }>,
  res: Response,
) {
  res.json(
    await operatorService.answerExtension(
      currentUserId(req),
      req.params.code,
      req.params.id,
      Boolean(req.body.isApproved),
    ),
  )
}
export async function getOperatorFileUrl(
  req: Request<{ code: string; id: string }>,
  res: Response,
) {
  res.json(
    await operatorService.getBookingFileUrl(currentUserId(req), req.params.code, req.params.id),
  )
}
export async function getFinance(req: Request, res: Response) {
  res.json(await operatorService.getFinanceSummary(currentUserId(req)))
}

// ---------- Admin ----------
export async function adminStats(_req: Request, res: Response) {
  res.json(await adminService.getStats())
}
export async function adminListOperators(req: Request, res: Response) {
  const { page, limit } = pageParams(req)
  res.json(
    await adminService.listOperators(
      page,
      limit,
      typeof req.query.status === 'string' ? req.query.status : undefined,
    ),
  )
}
export async function adminGetOperator(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.getOperator(req.params.id))
}
export async function adminVerifyOperator(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.verifyOperator(currentUserId(req), req.params.id, req.body))
}
export async function adminSuspendOperator(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.suspendOperator(currentUserId(req), req.params.id, req.body))
}
export async function adminListVehicles(req: Request, res: Response) {
  const { page, limit } = pageParams(req)
  res.json(
    await adminService.listVehicles(
      page,
      limit,
      typeof req.query.status === 'string' ? req.query.status : undefined,
    ),
  )
}
export async function adminGetVehicle(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.getVehicle(req.params.id))
}
export async function adminDecideVehicle(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.decideVehicle(currentUserId(req), req.params.id, req.body))
}
export async function adminSuspendVehicle(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.suspendVehicle(currentUserId(req), req.params.id, req.body))
}
export async function adminDecideDocument(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.decideDocument(currentUserId(req), req.params.id, req.body))
}
export async function adminDocDownloadUrl(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.getDocumentDownloadUrl(currentUserId(req), req.params.id))
}
export async function adminListRenters(req: Request, res: Response) {
  const { page, limit } = pageParams(req)
  res.json(await adminService.listRenters(page, limit))
}
export async function adminGetRenter(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.getRenter(req.params.id))
}
export async function adminDecideRenter(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.decideRenter(req.params.id, req.body))
}
export async function adminListBookings(req: Request, res: Response) {
  const { page, limit } = pageParams(req)
  res.json(
    await adminService.listBookings(
      page,
      limit,
      typeof req.query.status === 'string' ? req.query.status : undefined,
    ),
  )
}
export async function adminGetBooking(req: Request<{ code: string }>, res: Response) {
  res.json(await adminService.getBooking(req.params.code))
}
export async function adminCancelBooking(req: Request<{ code: string }>, res: Response) {
  res.json(await adminService.cancelBooking(currentUserId(req), req.params.code, req.body.reason))
}
export async function adminBookingFileUrl(
  req: Request<{ code: string; id: string }>,
  res: Response,
) {
  res.json(
    await adminService.getBookingFileUrl(currentUserId(req), req.params.code, req.params.id),
  )
}
export async function adminListClaims(req: Request, res: Response) {
  const { page, limit } = pageParams(req)
  res.json(await adminService.listClaims(page, limit))
}
export async function adminDecideClaim(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.decideClaim(currentUserId(req), req.params.id, req.body))
}
export async function adminListPayments(_req: Request, res: Response) {
  res.json({ items: [], total: 0, page: 1, limit: 20 })
}
export async function adminListRefunds(_req: Request, res: Response) {
  res.json({ items: [], total: 0, page: 1, limit: 20 })
}
export async function adminListComplaints(req: Request, res: Response) {
  const { page, limit } = pageParams(req)
  res.json(await adminService.listComplaints(page, limit))
}
export async function adminDecideComplaint(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.decideComplaint(currentUserId(req), req.params.id, req.body))
}
export async function adminListCategories(_req: Request, res: Response) {
  res.json(await adminService.listCategories())
}
export async function adminCreateCategory(req: Request, res: Response) {
  res.status(201).json(await adminService.createCategory(req.body))
}
export async function adminUpdateCategory(req: Request<{ key: string }>, res: Response) {
  res.json(await adminService.updateCategory(req.params.key, req.body))
}
export async function adminGetSettings(_req: Request, res: Response) {
  res.json(await adminService.readSettings())
}
export async function adminUpdateSettings(req: Request, res: Response) {
  res.json(await adminService.updateSettings(currentUserId(req), req.body))
}
export async function adminListAudit(req: Request, res: Response) {
  const { page, limit } = pageParams(req)
  res.json(await adminService.listAudit(page, limit))
}
export async function adminSummaryReport(req: Request, res: Response) {
  res.json(
    await adminService.getSummaryReport(
      typeof req.query.from === 'string' ? req.query.from : undefined,
      typeof req.query.to === 'string' ? req.query.to : undefined,
    ),
  )
}
