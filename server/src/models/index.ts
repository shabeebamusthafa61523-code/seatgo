import { AuditLogModel } from './AuditLog.js'
import { BookingModel } from './Booking.js'
import { ComplaintModel } from './Complaint.js'
import { DriverDocumentModel } from './DriverDocument.js'
import { DriverProfileModel } from './DriverProfile.js'
import { GoodsBookingModel } from './GoodsBooking.js'
import { GoodsProviderProfileModel } from './GoodsProviderProfile.js'
import { GoodsQuoteModel } from './GoodsQuote.js'
import { GoodsVehicleModel } from './GoodsVehicle.js'
import { GoodsVehicleCategoryModel } from './GoodsVehicleCategory.js'
import { NotificationModel } from './Notification.js'
import { PassengerProfileModel } from './PassengerProfile.js'
import { PaymentModel } from './Payment.js'
import { ReviewModel } from './Review.js'
import { RideModel } from './Ride.js'
import { SessionModel } from './Session.js'
import { StoredFileModel } from './StoredFile.js'
import { UserModel } from './User.js'
import { VehicleModel } from './Vehicle.js'

/** Every model, so that all indexes are built at startup. */
export const models: { init: () => Promise<unknown> }[] = [
  UserModel,
  SessionModel,
  PassengerProfileModel,
  DriverProfileModel,
  VehicleModel,
  DriverDocumentModel,
  StoredFileModel,
  RideModel,
  BookingModel,
  PaymentModel,
  ReviewModel,
  NotificationModel,
  ComplaintModel,
  AuditLogModel,
  GoodsVehicleCategoryModel,
  GoodsProviderProfileModel,
  GoodsVehicleModel,
  GoodsBookingModel,
  GoodsQuoteModel,
]
