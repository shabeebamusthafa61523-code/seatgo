import { Router } from 'express'
import * as bookingController from '../controllers/booking.controller.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { requireServiceEnabled } from '../middleware/serviceStatus.js'
import { validateBody, validateParams } from '../middleware/validate.js'
import { createBookingSchema, reviewSchema } from '../validators/booking.validators.js'
import { bookingParams } from '../validators/common.js'

/** The signed-in passenger's own bookings. */
export const bookingRouter = Router()

bookingRouter.use(requireAuth, requireRole('passenger'))
bookingRouter.get('/', bookingController.listBookings)
bookingRouter.post(
  '/',
  requireServiceEnabled('rides'),
  validateBody(createBookingSchema),
  bookingController.createBooking,
)
bookingRouter.get('/:code', validateParams(bookingParams), bookingController.getBooking)
bookingRouter.post('/:code/cancel', validateParams(bookingParams), bookingController.cancelBooking)
bookingRouter.post(
  '/:code/review',
  validateParams(bookingParams),
  validateBody(reviewSchema),
  bookingController.reviewBooking,
)
