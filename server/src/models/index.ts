import { AssistanceProviderProfileModel } from './AssistanceProviderProfile.js'
import { AssistanceRequestModel } from './AssistanceRequest.js'
import { AssistanceServiceTypeModel } from './AssistanceServiceType.js'
import { AssistanceSettingsModel, CoverageAreaModel } from './AssistanceSettings.js'
import { AssistanceVehicleModel } from './AssistanceVehicle.js'
import { AuditLogModel } from './AuditLog.js'
import { BookingModel } from './Booking.js'
import { ComplaintModel } from './Complaint.js'
import { CustomerVehicleModel } from './CustomerVehicle.js'
import { DispatchOfferModel } from './DispatchOffer.js'
import { DriverDocumentModel } from './DriverDocument.js'
import { DriverProfileModel } from './DriverProfile.js'
import { GoodsBookingModel } from './GoodsBooking.js'
import { GoodsProviderProfileModel } from './GoodsProviderProfile.js'
import { GoodsQuoteModel } from './GoodsQuote.js'
import { GoodsVehicleModel } from './GoodsVehicle.js'
import { GoodsVehicleCategoryModel } from './GoodsVehicleCategory.js'
import { JobModel } from './Job.js'
import { NotificationModel } from './Notification.js'
import { PassengerProfileModel } from './PassengerProfile.js'
import { PaymentModel } from './Payment.js'
import { RentalBookingModel } from './RentalBooking.js'
import { RentalCalendarSlotModel } from './RentalCalendarSlot.js'
import { RentalCategoryModel } from './RentalCategory.js'
import { RentalOperatorProfileModel } from './RentalOperatorProfile.js'
import { RentalSettingsModel } from './RentalSettings.js'
import { RentalVehicleModel } from './RentalVehicle.js'
import { RenterVerificationModel } from './RenterVerification.js'
import { ReviewModel } from './Review.js'
import { RideModel } from './Ride.js'
import { ServiceDocumentModel } from './ServiceDocument.js'
import { ServiceReviewModel } from './ServiceReview.js'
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
  JobModel,
  ServiceReviewModel,
  AssistanceServiceTypeModel,
  AssistanceSettingsModel,
  CoverageAreaModel,
  CustomerVehicleModel,
  AssistanceProviderProfileModel,
  AssistanceVehicleModel,
  ServiceDocumentModel,
  AssistanceRequestModel,
  DispatchOfferModel,
  RentalCategoryModel,
  RentalSettingsModel,
  RentalOperatorProfileModel,
  RentalVehicleModel,
  RentalCalendarSlotModel,
  RentalBookingModel,
  RenterVerificationModel,
]
