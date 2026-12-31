import { ComplaintModel } from '../models/Complaint.js'
import type { RentalBookingDocument } from '../models/RentalBooking.js'
import { RentalOperatorProfileModel, type RentalOperatorProfileDocument } from '../models/RentalOperatorProfile.js'
import type { RentalSettingsDocument } from '../models/RentalSettings.js'
import type { RentalVehicleDocument } from '../models/RentalVehicle.js'
import { RenterVerificationModel } from '../models/RenterVerification.js'
import { ServiceDocumentModel, type ServiceDocumentRecord } from '../models/ServiceDocument.js'
import { StoredFileModel } from '../models/StoredFile.js'
import { UserModel } from '../models/User.js'
import { getRentalSettings } from './rentalConfig.service.js'

export function formatDocLabel(kind: string): string {
  return kind
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

export function serializeDocRequirements(kinds: string[]) {
  return kinds.map((kind) => ({
    kind,
    label: formatDocLabel(kind),
    isRequired: true,
    needsExpiry: false,
  }))
}

export function serializeServiceDocument(doc: ServiceDocumentRecord) {
  return {
    id: doc.id,
    kind: doc.kind,
    fileName: doc.fileName,
    status: doc.status,
    expiresOn: doc.expiresOn,
    rejectionReason: doc.rejectionReason,
    submittedAt: doc.createdAt.getTime(),
  }
}

export function serializePrice(
  kind: 'estimate' | 'quote' | 'agreed' | 'final',
  lines: Array<{ label: string; amount: number }>,
  total: number,
) {
  return { kind, lines, total }
}

export async function loadPhotoRefs(photoIds: Array<{ toString(): string }>) {
  if (photoIds.length === 0) return []
  const ids = photoIds.map((id) => id.toString())
  const files = await StoredFileModel.find({ _id: { $in: ids }, status: 'active' }).select('secureUrl')
  const urlMap = new Map(files.map((f) => [f.id, f.secureUrl]))
  return ids.map((id) => ({ id, url: urlMap.get(id) }))
}

export function serializeRates(rates?: RentalVehicleDocument['rates']) {
  if (!rates) return null
  return {
    hourly: rates.hourly,
    daily: rates.daily,
    weekly: rates.weekly,
    packages: [],
    includedKmPerDay: rates.includedKmPerDay ?? 250,
    extraKm: rates.extraKmRate ?? 12,
    extraHour: rates.extraHourRate ?? 150,
    extraKmRate: rates.extraKmRate ?? 12,
    extraHourRate: rates.extraHourRate ?? 150,
    chauffeurPerDay: 0,
    deposit: rates.deposit ?? 0,
    fuelPolicy: rates.fuelPolicy ?? 'Excluded — billed as per actuals',
    tollPolicy: rates.tollPolicy ?? 'Tolls and parking paid by customer',
  }
}

export async function serializeVehicle(
  vehicle: RentalVehicleDocument,
  options?: {
    settings?: RentalSettingsDocument
    documents?: ServiceDocumentRecord[]
    operator?: { id: string; name: string }
  },
) {
  const settings = options?.settings ?? (await getRentalSettings())
  const docs =
    options?.documents ??
    (await ServiceDocumentModel.find({ service: 'rental', vehicle: vehicle._id }).sort({ createdAt: -1 }))
  const photos = await loadPhotoRefs(vehicle.photoIds)
  const hasRates = Boolean(
    vehicle.rates &&
      (vehicle.rates.hourly != null || vehicle.rates.daily != null || vehicle.rates.weekly != null),
  )

  return {
    id: vehicle.id,
    _id: vehicle.id,
    category: vehicle.categoryKey,
    categoryKey: vehicle.categoryKey,
    name: vehicle.name,
    description: vehicle.description,
    registration: vehicle.registration,
    isCommercial: vehicle.isCommercial,
    year: vehicle.year,
    seats: vehicle.seats,
    luggage: vehicle.luggage,
    hasAc: vehicle.hasAc,
    transmission: vehicle.transmission,
    fuel: vehicle.fuel,
    hasChauffeur: vehicle.hasChauffeur,
    photos,
    photoIds: vehicle.photoIds.map((id) => id.toString()),
    documents: docs.map(serializeServiceDocument),
    requiredDocuments: serializeDocRequirements(settings.requiredVehicleDocuments),
    status: vehicle.status,
    rejectionReason: vehicle.rejectionReason,
    suspensionReason: vehicle.suspensionReason,
    revision: vehicle.revision,
    hasRates,
    rates: serializeRates(vehicle.rates) ?? undefined,
    ...(options?.operator ? { operator: options.operator } : {}),
  }
}

export async function serializeOperatorProfile(
  op: RentalOperatorProfileDocument,
  options?: {
    settings?: RentalSettingsDocument
    documents?: ServiceDocumentRecord[]
    vehicles?: RentalVehicleDocument[]
  },
) {
  const [settings, docs] = await Promise.all([
    options?.settings ?? getRentalSettings(),
    options?.documents ??
      ServiceDocumentModel.find({
        service: 'rental',
        provider: op._id,
        vehicle: { $exists: false },
      }).sort({ createdAt: -1 }),
  ])

  return {
    id: op.id,
    kind: op.operatorType,
    operatorType: op.operatorType,
    businessName: op.businessName,
    contactName: op.contactName,
    phone: op.phone,
    address: op.address,
    about: op.about,
    areas: op.areas,
    status: op.verificationStatus,
    verificationStatus: op.verificationStatus,
    rejectionReason: op.rejectionReason,
    isSuspended: op.isSuspended,
    suspensionReason: op.suspensionReason,
    completedBookings: op.completedBookings,
    cancelledBookings: op.cancelledBookings,
    rating: op.ratingAverage,
    ratingAverage: op.ratingAverage,
    ratingCount: op.ratingCount,
    documents: docs.map(serializeServiceDocument),
    requiredDocuments: serializeDocRequirements(settings.requiredOperatorDocuments),
    history: [],
    ...(options?.vehicles
      ? {
          vehicles: options.vehicles.map((v) => ({
            id: v.id,
            name: v.name,
            registration: v.registration,
            status: v.status,
          })),
        }
      : {}),
  }
}

function mapDepositStatus(booking: RentalBookingDocument): 'due' | 'held' | 'returned' | 'partly_kept' | 'none' {
  if (booking.depositAmount <= 0) return 'none'
  if (['pending_payment', 'pending_approval'].includes(booking.status)) return 'due'
  if (booking.depositRetainedAmount && booking.depositRetainedAmount > 0) return 'partly_kept'
  if (booking.depositRefundedAmount != null && booking.depositRefundedAmount >= booking.depositAmount) {
    return 'returned'
  }
  if (['cancelled', 'declined', 'expired'].includes(booking.status)) return 'returned'
  return 'held'
}

export async function serializeBookingFull(
  booking: RentalBookingDocument,
  role: 'customer' | 'operator' | 'admin',
) {
  const showPhones = [
    'confirmed',
    'handed_over',
    'overdue',
    'returned',
    'inspected',
    'disputed',
    'closed',
  ].includes(booking.status)

  const [customer, operator, complaints, renterVer] = await Promise.all([
    UserModel.findById(booking.customer).select('name phone email'),
    RentalOperatorProfileModel.findById(booking.operator).select('businessName contactName phone ratingAverage'),
    ComplaintModel.find({ rentalBooking: booking._id }).sort({ createdAt: -1 }),
    RenterVerificationModel.findOne({ user: booking.customer }).select('status'),
  ])

  const condition: Record<string, unknown> = {}
  for (const c of booking.conditionReports) {
    condition[c.stage] = {
      odometerKm: c.odometerKm,
      fuelPercent: c.fuelPercent,
      marks: c.notes,
      checklist: [],
      photoIds: c.photoIds.map((id) => id.toString()),
      recordedAt: c.recordedAt.getTime(),
      customerAnswer:
        c.isAgreed != null
          ? {
              isAgreed: c.isAgreed,
              comment: c.customerComment,
              at: (c.answeredAt ?? c.recordedAt).getTime(),
            }
          : undefined,
    }
  }

  const price = serializePrice(
    'agreed',
    [{ label: 'Rental fare', amount: booking.rentAmount }],
    booking.rentAmount,
  )

  const canCancel = ['pending_payment', 'pending_approval', 'confirmed'].includes(booking.status)
  const hoursBefore = (booking.startsAt.getTime() - Date.now()) / 3_600_000
  const cancelCharge =
    hoursBefore >= booking.freeCancelHours
      ? 0
      : Math.round((booking.rentAmount * booking.cancellationFeePercent) / 100)

  return {
    // Frontend RentalBooking / OperatorBooking fields
    id: booking.code,
    code: booking.code,
    status: booking.status,
    vehicle: {
      id: booking.vehicle.toString(),
      name: booking.vehicleName,
      category: booking.categoryKey,
    },
    vehicleId: booking.vehicle.toString(),
    vehicleName: booking.vehicleName,
    categoryKey: booking.categoryKey,
    startsAt: booking.startsAt.getTime(),
    endsAt: booking.endsAt.getTime(),
    pickup: booking.pickup,
    destination: booking.destination,
    passengers: booking.passengers,
    customer: {
      name: customer?.name ?? 'Customer',
      phone: showPhones || role === 'admin' ? customer?.phone : undefined,
      email: role === 'admin' ? customer?.email : undefined,
    },
    operator: {
      id: booking.operator.toString(),
      name: operator?.businessName ?? operator?.contactName ?? 'Operator',
      rating: operator?.ratingAverage ?? 0,
      phone: showPhones || role === 'admin' ? operator?.phone : undefined,
    },
    chauffeur:
      showPhones && booking.chauffeurName
        ? { name: booking.chauffeurName, phone: booking.chauffeurPhone }
        : undefined,
    price,
    rentAmount: booking.rentAmount,
    depositAmount: booking.depositAmount,
    deposit: {
      amount: booking.depositAmount,
      status: mapDepositStatus(booking),
    },
    depositRefundedAmount: booking.depositRefundedAmount,
    depositRetainedAmount: booking.depositRetainedAmount,
    payments: [],
    condition,
    conditionReports: booking.conditionReports.map((c) => ({
      stage: c.stage,
      odometerKm: c.odometerKm,
      fuelPercent: c.fuelPercent,
      notes: c.notes,
      photoIds: c.photoIds.map((id) => id.toString()),
      isAgreed: c.isAgreed,
      customerComment: c.customerComment,
      recordedAt: c.recordedAt.getTime(),
    })),
    extensions: booking.extensions.map((ex) => ({
      id: ex.id,
      endsAt: ex.endsAt.getTime(),
      amount: ex.amount,
      price: serializePrice('quote', [{ label: 'Extension', amount: ex.amount }], ex.amount),
      status: ex.status,
      createdAt: ex.createdAt.getTime(),
    })),
    claims: booking.claims.map((cl) => ({
      id: cl.id,
      description: cl.description,
      amount: cl.amount,
      photoIds: cl.photoIds.map((id) => id.toString()),
      status: cl.status,
      response: cl.customerResponse,
      customerResponse: cl.customerResponse,
      decidedAmount: cl.decidedAmount,
      adminReason: cl.adminReason,
      decision:
        cl.decidedAmount != null && cl.decidedAt
          ? {
              amount: cl.decidedAmount,
              reason: cl.adminReason ?? '',
              at: cl.decidedAt.getTime(),
            }
          : undefined,
      createdAt: cl.createdAt.getTime(),
    })),
    complaints: complaints.map((c) => ({
      id: c.id,
      category: c.category,
      description: c.description,
      status: c.status,
      resolution: c.resolution,
      createdAt: c.createdAt.getTime(),
    })),
    history: booking.history.map((h) => ({
      status: h.status,
      actor: h.by === 'operator' ? 'provider' : h.by,
      by: h.by,
      note: h.note,
      at: h.at.getTime(),
    })),
    cancellation: {
      isAllowed: canCancel,
      charge: canCancel ? cancelCharge : 0,
      note: `Free cancellation up to ${booking.freeCancelHours} hour(s) before pickup.`,
    },
    cancellationFee: booking.cancellationFee,
    cancellationReason: booking.cancellationReason,
    cancelReason: booking.cancellationReason,
    reviewed: {
      operator: booking.operatorRating != null,
      vehicle: booking.vehicleRating != null,
    },
    operatorRating: booking.operatorRating,
    vehicleRating: booking.vehicleRating,
    termsVersion: booking.termsVersion,
    holdExpiresAt: booking.holdExpiresAt?.getTime(),
    withChauffeur: booking.withChauffeur ?? true,
    renterStatus: renterVer?.status ?? 'unverified',
    ...(role === 'admin' ? { commissionPercent: booking.commissionPercent } : {}),
    createdAt: booking.createdAt.getTime(),
    updatedAt: booking.updatedAt.getTime(),
  }
}

export function serializeSettings(s: RentalSettingsDocument) {
  return {
    // Frontend RentalSettings shape
    terms: s.termsRules.join('\n'),
    cancellation: {
      freeHoursBefore: s.freeCancelHours,
      laterChargePercent: s.cancellationFeePercent,
      noShowChargePercent: 100,
    },
    commissionPercent: s.commissionPercent,
    selfDriveEnabled: Boolean(s.selfDriveEnabled),
    booking: {
      minNoticeHours: s.minNoticeHours,
      maxDays: s.maxDurationDays,
      paymentMinutes: s.paymentMinutes,
      turnaroundMinutes: s.gapMinutes,
    },
    renterDocuments: serializeDocRequirements(s.requiredRenterDocuments),
    // Legacy flat fields preserved
    minNoticeHours: s.minNoticeHours,
    maxDurationDays: s.maxDurationDays,
    gapMinutes: s.gapMinutes,
    paymentMinutes: s.paymentMinutes,
    quoteTtlMinutes: s.quoteTtlMinutes,
    claimWindowHours: s.claimWindowHours,
    cancellationFeePercent: s.cancellationFeePercent,
    freeCancelHours: s.freeCancelHours,
    requiredOperatorDocuments: s.requiredOperatorDocuments,
    requiredVehicleDocuments: s.requiredVehicleDocuments,
    requiredRenterDocuments: s.requiredRenterDocuments,
    renterIdentityFields: s.renterIdentityFields,
    termsVersion: s.termsVersion,
    termsRules: s.termsRules,
  }
}
