import type { Request, Response } from 'express'
import * as profileService from '../services/profile.service.js'
import { currentUserId } from '../utils/currentUser.js'
import type {
  UpdateDriverInput,
  UpdatePassengerInput,
  UpdateUserInput,
} from '../validators/profile.validators.js'

export async function getMe(req: Request, res: Response): Promise<void> {
  res.json(profileService.toUserView(await profileService.getUser(currentUserId(req))))
}

export async function updateMe(req: Request, res: Response): Promise<void> {
  res.json(await profileService.updateUser(currentUserId(req), req.body as UpdateUserInput))
}

export async function getPassenger(req: Request, res: Response): Promise<void> {
  res.json(await profileService.getPassenger(currentUserId(req)))
}

export async function updatePassenger(req: Request, res: Response): Promise<void> {
  res.json(
    await profileService.updatePassenger(currentUserId(req), req.body as UpdatePassengerInput),
  )
}

export async function becomeDriver(req: Request, res: Response): Promise<void> {
  res.status(201).json(await profileService.becomeDriver(currentUserId(req)))
}

export async function getDriver(req: Request, res: Response): Promise<void> {
  res.json(await profileService.getDriver(currentUserId(req)))
}

export async function updateDriver(req: Request, res: Response): Promise<void> {
  res.json(await profileService.updateDriver(currentUserId(req), req.body as UpdateDriverInput))
}
