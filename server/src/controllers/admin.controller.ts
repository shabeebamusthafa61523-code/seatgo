import type { Request, Response } from 'express'
import { parseQuery } from '../middleware/validate.js'
import * as adminService from '../services/admin.service.js'
import * as verificationService from '../services/verification.service.js'
import { currentUserId } from '../utils/currentUser.js'
import {
  listDriversQuery,
  listUsersQuery,
  type ReviewDocumentInput,
  type ReviewDriverInput,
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

export async function listUsers(req: Request, res: Response): Promise<void> {
  res.json(await adminService.listUsers(parseQuery(listUsersQuery, req.query)))
}

export async function setUserStatus(req: WithId, res: Response): Promise<void> {
  const { status } = req.body as { status: 'active' | 'suspended' }
  res.json(await adminService.setUserStatus(currentUserId(req as Request), req.params.id, status))
}
