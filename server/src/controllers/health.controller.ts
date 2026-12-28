import type { Request, Response } from 'express'
import * as healthService from '../services/health.service.js'

export function getHealth(_req: Request, res: Response): void {
  res.json(healthService.getHealth())
}
