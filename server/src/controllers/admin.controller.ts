import type { Request, Response } from 'express'
import { parseQuery } from '../middleware/validate.js'
import * as adminService from '../services/admin.service.js'
import { listAudit } from '../services/audit.service.js'
import { getAdminDocumentDownloadUrl, purgeExpiredDocuments as purgeExpired } from '../services/file.service.js'
import * as platformSettingsService from '../services/platformSettings.service.js'
import { cancelRideAsAdmin } from '../services/ride.service.js'
import * as verificationService from '../services/verification.service.js'
import { currentUserId } from '../utils/currentUser.js'
import { pageQuery } from '../validators/common.js'
import {
  listBookingsQuery,
  listDriversQuery,
  listRidesQuery,
  listUsersQuery,
  type PlatformSettingsInput,
  type ReviewDocumentInput,
  type ReviewDriverInput,
  type UserStatusInput,
} from '../validators/admin.validators.js'

type WithId = Request<{ id: string }>

export async function listDrivers(req: Request, res: Response): Promise<void> {
  res.json(await adminService.listDrivers(parseQuery(listDriversQuery, req.query)))
}

export async function getDriver(req: WithId, res: Response): Promise<void> {
  res.json(await adminService.getDriverForReview(req.params.id))
}

export async function reviewDriver(req: WithId, res: Response): Promise<void> {
  const adminId = currentUserId(req as Request)
  const input = req.body as ReviewDriverInput
  res.json(await verificationService.reviewDriver(adminId, req.params.id, input))
}

export async function reviewDocument(req: WithId, res: Response): Promise<void> {
  const adminId = currentUserId(req as Request)
  const input = req.body as ReviewDocumentInput
  res.json(await verificationService.reviewDocument(adminId, req.params.id, input))
}

export async function getDocumentDownloadUrl(req: WithId, res: Response): Promise<void> {
  res.json(await getAdminDocumentDownloadUrl(currentUserId(req as Request), req.params.id))
}

export async function purgeExpiredDocuments(req: Request, res: Response): Promise<void> {
  res.json(await purgeExpired(currentUserId(req)))
}

export async function listUsers(req: Request, res: Response): Promise<void> {
  res.json(await adminService.listUsers(parseQuery(listUsersQuery, req.query)))
}

export async function setUserStatus(req: WithId, res: Response): Promise<void> {
  const input = req.body as UserStatusInput
  res.json(await adminService.setUserStatus(currentUserId(req as Request), req.params.id, input))
}

export async function getUser(req: WithId, res: Response): Promise<void> {
  res.json(await adminService.getUserDetails(req.params.id))
}

export async function getStats(_req: Request, res: Response): Promise<void> {
  res.json(await adminService.getStats())
}

export async function listRides(req: Request, res: Response): Promise<void> {
  res.json(await adminService.listRides(parseQuery(listRidesQuery, req.query)))
}

export async function getRide(req: WithId, res: Response): Promise<void> {
  res.json(await adminService.getRideDetails(req.params.id))
}

export async function cancelRide(req: WithId, res: Response): Promise<void> {
  const { reason } = req.body as { reason: string }
  await cancelRideAsAdmin(currentUserId(req as Request), req.params.id, reason)
  res.json(await adminService.getRideDetails(req.params.id))
}

export async function listBookings(req: Request, res: Response): Promise<void> {
  res.json(await adminService.listBookings(parseQuery(listBookingsQuery, req.query)))
}

export async function getBooking(req: Request<{ code: string }>, res: Response): Promise<void> {
  res.json(await adminService.getBookingDetails(req.params.code))
}

export async function listAuditLog(req: Request, res: Response): Promise<void> {
  res.json(await listAudit(parseQuery(pageQuery, req.query)))
}

export async function getSettings(_req: Request, res: Response): Promise<void> {
  res.json(await platformSettingsService.getPlatformSettings())
}

export async function updateSettings(req: Request, res: Response): Promise<void> {
  const input = req.body as PlatformSettingsInput
  res.json(await platformSettingsService.updatePlatformSettings(currentUserId(req), input))
}
