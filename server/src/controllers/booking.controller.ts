import type { Request, Response } from 'express'
import * as bookingService from '../services/booking.service.js'
import * as reviewService from '../services/review.service.js'
import { currentUserId } from '../utils/currentUser.js'
import type { CreateBookingInput, ReviewInput } from '../validators/booking.validators.js'

type WithCode = Request<{ code: string }>

export async function createBooking(req: Request, res: Response): Promise<void> {
  const input = req.body as CreateBookingInput
  res.status(201).json(await bookingService.createBooking(currentUserId(req), input))
}

export async function listBookings(req: Request, res: Response): Promise<void> {
  res.json(await bookingService.listBookings(currentUserId(req)))
}

export async function getBooking(req: WithCode, res: Response): Promise<void> {
  res.json(await bookingService.getBooking(currentUserId(req as Request), req.params.code))
}

export async function cancelBooking(req: WithCode, res: Response): Promise<void> {
  res.json(await bookingService.cancelBooking(currentUserId(req as Request), req.params.code))
}

export async function reviewBooking(req: WithCode, res: Response): Promise<void> {
  const input = req.body as ReviewInput
  await reviewService.createReview(currentUserId(req as Request), req.params.code, input)
  res.status(201).json({ message: 'Thank you for your review' })
}
