import type { Request, Response } from 'express'
import { parseQuery } from '../middleware/validate.js'
import * as adminService from '../services/assistanceAdmin.service.js'
import * as customerService from '../services/assistanceCustomer.service.js'
import * as providerService from '../services/assistanceProvider.service.js'
import { currentUserId } from '../utils/currentUser.js'
import { servicesQuerySchema } from '../validators/assistance.validators.js'

function pageParams(req: Request) {
  const page = Math.max(1, Number(req.query.page) || 1)
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20))
  return { page, limit }
}

// ---------- Customer ----------
export async function listServices(req: Request, res: Response) {
  res.json(await customerService.listServices(parseQuery(servicesQuerySchema, req.query)))
}
export async function listCustomerVehicles(req: Request, res: Response) {
  res.json(await customerService.listCustomerVehicles(currentUserId(req)))
}
export async function createCustomerVehicle(req: Request, res: Response) {
  res.status(201).json(await customerService.createCustomerVehicle(currentUserId(req), req.body))
}
export async function deleteCustomerVehicle(req: Request<{ id: string }>, res: Response) {
  await customerService.deleteCustomerVehicle(currentUserId(req), req.params.id)
  res.status(204).end()
}
export async function estimate(req: Request, res: Response) {
  res.json(await customerService.estimateRequest(currentUserId(req), req.body))
}
export async function createRequest(req: Request, res: Response) {
  res.status(201).json(await customerService.createRequest(currentUserId(req), req.body))
}
export async function listCustomerRequests(req: Request, res: Response) {
  const { page, limit } = pageParams(req)
  res.json(await customerService.listCustomerRequests(currentUserId(req), page, limit))
}
export async function getCustomerRequest(req: Request<{ code: string }>, res: Response) {
  res.json(await customerService.getCustomerRequest(currentUserId(req), req.params.code))
}
export async function cancelCustomerRequest(req: Request<{ code: string }>, res: Response) {
  res.json(
    await customerService.cancelCustomerRequest(
      currentUserId(req),
      req.params.code,
      req.body?.reason,
    ),
  )
}
export async function escalateRequest(req: Request<{ code: string }>, res: Response) {
  res.json(await customerService.escalateCustomerRequest(currentUserId(req), req.params.code))
}
export async function answerQuote(
  req: Request<{ code: string; id: string }>,
  res: Response,
) {
  res.json(
    await customerService.answerQuote(
      currentUserId(req),
      req.params.code,
      req.params.id,
      Boolean(req.body.isAccepted),
    ),
  )
}
export async function answerExtra(
  req: Request<{ code: string; id: string }>,
  res: Response,
) {
  res.json(
    await customerService.answerExtra(
      currentUserId(req),
      req.params.code,
      req.params.id,
      Boolean(req.body.isApproved),
    ),
  )
}
export async function confirmCompletion(req: Request<{ code: string }>, res: Response) {
  res.json(await customerService.confirmCompletion(currentUserId(req), req.params.code))
}
export async function reviewRequest(req: Request<{ code: string }>, res: Response) {
  res.json(await customerService.reviewRequest(currentUserId(req), req.params.code, req.body))
}
export async function createCustomerComplaint(req: Request<{ code: string }>, res: Response) {
  res
    .status(201)
    .json(
      await customerService.createCustomerComplaint(currentUserId(req), req.params.code, req.body),
    )
}
export async function getCustomerFileUrl(
  req: Request<{ code: string; id: string }>,
  res: Response,
) {
  res.json(
    await customerService.getCustomerRequestFileUrl(
      currentUserId(req),
      req.params.code,
      req.params.id,
    ),
  )
}

// ---------- Provider ----------
export async function getProviderProfile(req: Request, res: Response) {
  res.json(await providerService.getOwnProfile(currentUserId(req)))
}
export async function registerProvider(req: Request, res: Response) {
  res.status(201).json(await providerService.registerProvider(currentUserId(req), req.body))
}
export async function updateProvider(req: Request, res: Response) {
  res.json(await providerService.updateProvider(currentUserId(req), req.body))
}
export async function listSkills(_req: Request, res: Response) {
  res.json(await providerService.listAvailableSkills())
}
export async function updateSkills(req: Request, res: Response) {
  res.json(await providerService.updateProviderSkills(currentUserId(req), req.body.skills))
}
export async function submitVerification(req: Request, res: Response) {
  res.json(await providerService.submitVerification(currentUserId(req)))
}
export async function uploadDocument(req: Request, res: Response) {
  res.status(201).json(await providerService.uploadProviderDocument(currentUserId(req), req.body))
}
export async function uploadVehicleDocument(req: Request<{ id: string }>, res: Response) {
  res
    .status(201)
    .json(
      await providerService.uploadProviderDocument(currentUserId(req), req.body, req.params.id),
    )
}
export async function getOwnDocumentUrl(req: Request<{ id: string }>, res: Response) {
  res.json(await providerService.getOwnDocumentUrl(currentUserId(req), req.params.id))
}
export async function setOnline(req: Request, res: Response) {
  res.json(await providerService.setOnlineStatus(currentUserId(req), Boolean(req.body.isOnline)))
}
export async function updateLocation(req: Request, res: Response) {
  await providerService.updateLocation(currentUserId(req), req.body)
  res.status(204).end()
}
export async function getDashboard(req: Request, res: Response) {
  res.json(await providerService.getDashboard(currentUserId(req)))
}
export async function listProviderVehicles(req: Request, res: Response) {
  res.json(await providerService.listVehicles(currentUserId(req)))
}
export async function createProviderVehicle(req: Request, res: Response) {
  res.status(201).json(await providerService.createVehicle(currentUserId(req), req.body))
}
export async function updateProviderVehicle(req: Request<{ id: string }>, res: Response) {
  res.json(await providerService.updateVehicle(currentUserId(req), req.params.id, req.body))
}
export async function deleteProviderVehicle(req: Request<{ id: string }>, res: Response) {
  await providerService.deleteVehicle(currentUserId(req), req.params.id)
  res.status(204).end()
}
export async function listOffers(req: Request, res: Response) {
  res.json(await providerService.listOpenOffers(currentUserId(req)))
}
export async function acceptOffer(req: Request<{ id: string }>, res: Response) {
  res.json(await providerService.acceptOffer(currentUserId(req), req.params.id, req.body?.quote))
}
export async function declineOffer(req: Request<{ id: string }>, res: Response) {
  await providerService.declineOffer(currentUserId(req), req.params.id)
  res.status(204).end()
}
export async function listJobs(req: Request, res: Response) {
  const { page, limit } = pageParams(req)
  const group = typeof req.query.status === 'string' ? req.query.status : undefined
  res.json(await providerService.listJobs(currentUserId(req), page, limit, group))
}
export async function getJob(req: Request<{ code: string }>, res: Response) {
  res.json(await providerService.getJob(currentUserId(req), req.params.code))
}
export async function advanceJobStatus(req: Request<{ code: string }>, res: Response) {
  res.json(
    await providerService.advanceJobStatus(currentUserId(req), req.params.code, req.body.status),
  )
}
export async function startJob(req: Request<{ code: string }>, res: Response) {
  res.json(
    await providerService.startJobWithCode(currentUserId(req), req.params.code, req.body.startCode),
  )
}
export async function requestExtra(req: Request<{ code: string }>, res: Response) {
  res.json(await providerService.requestExtraCharge(currentUserId(req), req.params.code, req.body))
}
export async function addJobPhotos(req: Request<{ code: string }>, res: Response) {
  res.json(await providerService.addJobPhotos(currentUserId(req), req.params.code, req.body))
}
export async function cancelJob(req: Request<{ code: string }>, res: Response) {
  await providerService.cancelJob(currentUserId(req), req.params.code, req.body.reason)
  res.status(204).end()
}
export async function getJobFileUrl(
  req: Request<{ code: string; id: string }>,
  res: Response,
) {
  res.json(
    await providerService.getJobFileUrl(currentUserId(req), req.params.code, req.params.id),
  )
}
export async function getEarnings(req: Request, res: Response) {
  res.json(await providerService.getEarnings(currentUserId(req)))
}
export async function listProviderReviews(req: Request, res: Response) {
  const { page, limit } = pageParams(req)
  res.json(await providerService.listReviews(currentUserId(req), page, limit))
}
export async function createProviderComplaint(req: Request<{ code: string }>, res: Response) {
  res
    .status(201)
    .json(
      await providerService.createProviderComplaint(currentUserId(req), req.params.code, req.body),
    )
}

// ---------- Admin ----------
export async function adminStats(_req: Request, res: Response) {
  res.json(await adminService.getStats())
}
export async function adminBoard(_req: Request, res: Response) {
  res.json(await adminService.getBoard())
}
export async function adminListRequests(req: Request, res: Response) {
  const { page, limit } = pageParams(req)
  const status = typeof req.query.status === 'string' ? req.query.status : undefined
  res.json(await adminService.listRequests(page, limit, status))
}
export async function adminGetRequest(req: Request<{ code: string }>, res: Response) {
  res.json(await adminService.getRequest(req.params.code))
}
export async function adminAssign(req: Request<{ code: string }>, res: Response) {
  res.json(
    await adminService.assignProvider(
      currentUserId(req),
      req.params.code,
      req.body.providerId,
      req.body.reason,
    ),
  )
}
export async function adminDispatch(req: Request<{ code: string }>, res: Response) {
  res.json(
    await adminService.restartDispatch(currentUserId(req), req.params.code, req.body.reason),
  )
}
export async function adminCancelRequest(req: Request<{ code: string }>, res: Response) {
  res.json(await adminService.cancelRequest(currentUserId(req), req.params.code, req.body.reason))
}
export async function adminAdjustPrice(req: Request<{ code: string }>, res: Response) {
  res.json(
    await adminService.adjustPrice(
      currentUserId(req),
      req.params.code,
      req.body.lines,
      req.body.reason,
    ),
  )
}
export async function adminRequestFileUrl(
  req: Request<{ code: string; id: string }>,
  res: Response,
) {
  res.json(
    await adminService.getRequestFileUrl(currentUserId(req), req.params.code, req.params.id),
  )
}
export async function adminListProviders(req: Request, res: Response) {
  const { page, limit } = pageParams(req)
  const status = typeof req.query.status === 'string' ? req.query.status : undefined
  res.json(await adminService.listProviders(page, limit, status))
}
export async function adminGetProvider(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.getProvider(req.params.id))
}
export async function adminVerifyProvider(req: Request<{ id: string }>, res: Response) {
  res.json(
    await adminService.decideProviderVerification(currentUserId(req), req.params.id, req.body),
  )
}
export async function adminDecideSkill(
  req: Request<{ id: string; skill: string }>,
  res: Response,
) {
  res.json(
    await adminService.decideSkill(
      currentUserId(req),
      req.params.id,
      req.params.skill,
      req.body,
    ),
  )
}
export async function adminSuspendProvider(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.setSuspension(currentUserId(req), req.params.id, req.body))
}
export async function adminDecideVehicle(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.decideVehicle(currentUserId(req), req.params.id, req.body))
}
export async function adminDecideDocument(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.decideDocument(currentUserId(req), req.params.id, req.body))
}
export async function adminDocDownloadUrl(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.getDocumentDownloadUrl(currentUserId(req), req.params.id))
}
export async function adminListServices(_req: Request, res: Response) {
  res.json(await adminService.listServices())
}
export async function adminCreateService(req: Request, res: Response) {
  res.status(201).json(await adminService.createService(currentUserId(req), req.body))
}
export async function adminUpdateService(req: Request<{ key: string }>, res: Response) {
  res.json(await adminService.updateService(currentUserId(req), req.params.key, req.body))
}
export async function adminListAreas(_req: Request, res: Response) {
  res.json(await adminService.listAreas())
}
export async function adminCreateArea(req: Request, res: Response) {
  res.status(201).json(await adminService.createArea(req.body.name))
}
export async function adminSetAreaStatus(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.setAreaStatus(req.params.id, Boolean(req.body.isActive)))
}
export async function adminGetSettings(_req: Request, res: Response) {
  res.json(await adminService.readSettings())
}
export async function adminUpdateSettings(req: Request, res: Response) {
  res.json(await adminService.updateSettings(currentUserId(req), req.body))
}
export async function adminListComplaints(req: Request, res: Response) {
  const { page, limit } = pageParams(req)
  res.json(await adminService.listComplaints(page, limit))
}
export async function adminDecideComplaint(req: Request<{ id: string }>, res: Response) {
  res.json(await adminService.decideComplaint(currentUserId(req), req.params.id, req.body))
}
export async function adminListAudit(req: Request, res: Response) {
  const { page, limit } = pageParams(req)
  res.json(await adminService.listAudit(page, limit))
}
export async function adminSummaryReport(req: Request, res: Response) {
  const from = typeof req.query.from === 'string' ? req.query.from : undefined
  const to = typeof req.query.to === 'string' ? req.query.to : undefined
  res.json(await adminService.getSummaryReport(from, to))
}
export async function adminListRefunds(_req: Request, res: Response) {
  res.json({ items: [], total: 0, page: 1, limit: 20 })
}
