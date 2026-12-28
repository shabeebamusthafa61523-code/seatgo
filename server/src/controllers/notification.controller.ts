import type { Request, Response } from 'express'
import * as notificationService from '../services/notification.service.js'
import { currentUserId } from '../utils/currentUser.js'

export async function listNotifications(req: Request, res: Response): Promise<void> {
  res.json(await notificationService.listNotifications(currentUserId(req)))
}

export async function markRead(req: Request, res: Response): Promise<void> {
  const { ids } = req.body as { ids: string[] }
  await notificationService.markRead(currentUserId(req), ids)
  res.status(204).end()
}
