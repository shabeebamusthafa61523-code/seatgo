import type { NextFunction, Request, Response } from 'express'
import { getCachedPlatformStatus, type PlatformStatus } from '../services/platformSettings.service.js'
import { AppError } from '../utils/AppError.js'

const SERVICE_LABELS: Record<keyof PlatformStatus['services'], string> = {
  rides: 'Rides',
  goods: 'Goods transport',
  rental: 'Vehicle rental',
  assistance: 'Vehicle assistance',
}

/** Blocks new bookings/requests with 503 when maintenance mode is on or a service is turned off. */
export function requireServiceEnabled(service: keyof PlatformStatus['services']) {
  return async (_req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const status = await getCachedPlatformStatus()
      if (status.maintenance.enabled) {
        next(
          new AppError(
            503,
            status.maintenance.message || 'SeatGo is currently under maintenance. Please try again later.',
          ),
        )
        return
      }
      if (!status.services[service]) {
        next(
          new AppError(
            503,
            `${SERVICE_LABELS[service]} is temporarily unavailable. Please try again later.`,
          ),
        )
        return
      }
      next()
    } catch (error) {
      next(error)
    }
  }
}
