import { BookingModel } from '../models/Booking.js'
import { DriverProfileModel } from '../models/DriverProfile.js'
import { ReviewModel } from '../models/Review.js'
import { UserModel } from '../models/User.js'
import { AppError } from '../utils/AppError.js'
import { toIsoDate } from '../utils/time.js'
import { inTransaction } from '../utils/transaction.js'
import type { ReviewInput } from '../validators/booking.validators.js'

const LIST_LIMIT = 50

export async function createReview(passenger: string, code: string, input: ReviewInput) {
  await inTransaction(async (session) => {
    const booking = await BookingModel.findOne({ code, passenger }).session(session)
    if (!booking) throw new AppError(404, 'We could not find this booking.')
    if (booking.status !== 'completed') {
      throw new AppError(409, 'You can review a ride once it is completed.')
    }
    if (await ReviewModel.exists({ booking: booking._id }).session(session)) {
      throw new AppError(409, 'You have already reviewed this ride.')
    }

    const { _id, ride, driver } = booking
    await ReviewModel.create([{ ...input, booking: _id, ride, driver, passenger }], { session })
    // Recalculated by the database from the old average, so no review is lost.
    await DriverProfileModel.updateOne(
      { user: driver },
      [
        {
          $set: {
            rating: {
              $divide: [
                { $add: [{ $multiply: ['$rating', '$ratingCount'] }, input.rating] },
                { $add: ['$ratingCount', 1] },
              ],
            },
            ratingCount: { $add: ['$ratingCount', 1] },
          },
        },
      ],
      { session, updatePipeline: true },
    )
  })
}

export async function listReviews(driver: string) {
  const reviews = await ReviewModel.find({ driver }).sort({ createdAt: -1 }).limit(LIST_LIMIT)
  const authors = await UserModel.find({
    _id: { $in: reviews.map(({ passenger }) => passenger) },
  }).select('name')

  return reviews.map((review) => ({
    id: review.id as string,
    passengerName: authors.find(({ _id }) => _id.equals(review.passenger))?.name ?? 'Passenger',
    rating: review.rating,
    comment: review.comment,
    date: toIsoDate(review.createdAt),
  }))
}
