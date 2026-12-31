/**
 * Made-up data for designing and testing screens before the APIs exist. "npm run dev" uses it only
 * with VITE_SERVICE_SAMPLES=on, under a banner that says so. A production build never contains it.
 * Each sample is checked against the contract of its endpoint.
 */
import { addDays, today } from '@/lib/date'
import { adminApi, customerApi, providerApi } from '@/services/assistance.api'
import type { Endpoint } from '@/services/contract'
import { operatorApi, rentalAdminApi, renterApi } from '@/services/rental.api'
import type { Page } from '@/types/admin'
import type * as A from '@/types/assistance'
import type * as R from '@/types/rental'
import type { AdminComplaint, AuditRecord, DocumentRequirement, PublicReview, ReportRow, ServiceDocument } from '@/types/service'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const now = Date.now()
const pageOf = <Item>(items: Item[]): Page<Item> => ({ items, total: items.length, page: 1, limit: 20 })
const pin = { lat: 10.976, lng: 76.226 }
const nearby = { lat: 10.985, lng: 76.21 }

const requirements: DocumentRequirement[] = [
  { kind: 'licence', label: 'Sample licence', description: 'Both sides', isRequired: true, needsExpiry: true },
  { kind: 'other', label: 'Sample certificate', isRequired: false, needsExpiry: false },
]
const documents: ServiceDocument[] = [
  { id: 'doc-1', kind: 'licence', status: 'pending', expiresOn: addDays(today(), 200), submittedAt: now - DAY },
]
const review: PublicReview = { id: 'review-1', author: 'Sample customer', rating: 5, comment: 'Sample comment', createdAt: now - 3 * DAY }
const complaint: AdminComplaint = {
  id: 'case-1',
  category: 'price',
  description: 'Sample complaint about the price.',
  status: 'open',
  createdAt: now - DAY,
  reference: 'SASAMPLE1',
  reporter: { id: 'user-1', name: 'Sample customer', role: 'customer' },
  against: { id: 'provider-1', name: 'Sample provider' },
}
const audit: AuditRecord = { id: 'audit-1', adminName: 'Sample admin', action: 'Verified', subject: 'Sample provider', createdAt: now - DAY }
const report: ReportRow[] = [
  { label: 'Requests', value: 12, unit: 'count' },
  { label: 'Average arrival', value: 24, unit: 'minutes' },
  { label: 'Paid', value: 15000, unit: 'rupees' },
  { label: 'Completed', value: 83, unit: 'percent' },
]

/* Assistance */

const services: A.AssistanceService[] = [
  { key: 'towing', name: 'Towing', description: 'Takes your vehicle to a workshop or home', vehicleKinds: ['car', 'suv', 'van'], needsDestination: true, availability: 'available', callOutCharge: 500 },
  { key: 'puncture', name: 'Puncture repair', description: 'Repairs or changes a tyre where you are', vehicleKinds: ['two_wheeler', 'auto', 'car', 'suv'], needsDestination: false, availability: 'limited' },
  { key: 'jump_start', name: 'Battery jump-start', description: 'Starts a vehicle with an empty battery', vehicleKinds: ['car', 'suv', 'van'], needsDestination: false, availability: 'unknown' },
  { key: 'mechanical_repair', name: 'Repair on the road', description: 'A mechanic comes to you', vehicleKinds: ['two_wheeler', 'car', 'suv', 'truck'], needsDestination: false, availability: 'unavailable' },
  // Here to show that it stays hidden.
  { key: 'fuel_delivery', name: 'Fuel delivery', description: 'Held back', vehicleKinds: ['car'], needsDestination: false, availability: 'available' },
]
const customerVehicle: A.CustomerVehicle = { id: 'vehicle-1', kind: 'car', model: 'Sample hatchback', registration: 'KL 00 X 0001', colour: 'White' }
const estimate: A.AssistanceEstimate = {
  price: { kind: 'estimate', lines: [{ label: 'Call-out', amount: 500 }, { label: 'Distance', amount: 300 }], total: 800 },
  notes: ['Parts are not included.'],
  availability: 'available',
}
const request: A.AssistanceRequest = {
  id: 'SASAMPLE1',
  status: 'in_progress',
  service: { key: 'towing', name: 'Towing', needsDestination: true },
  vehicle: customerVehicle,
  location: { landmark: 'Next to the sample petrol pump', area: 'Perinthalmanna', pin },
  destination: { landmark: 'Sample workshop', area: 'Malappuram', pin: nearby },
  isSafe: true,
  description: 'Sample problem: the engine does not start.',
  photoIds: ['photo-1'],
  contact: { name: 'Sample customer', phone: '+91 90000 00001' },
  price: { kind: 'agreed', lines: [{ label: 'Call-out', amount: 500 }, { label: 'Distance', amount: 300 }], total: 800 },
  extras: [
    { id: 'extra-1', reason: 'Sample part: new battery clamp', lines: [{ label: 'Parts', amount: 250 }], total: 250, status: 'waiting', requestedAt: now - MINUTE },
  ],
  helper: { id: 'provider-1', name: 'Sample provider', rating: 4.6, jobsCompleted: 41, vehicle: { model: 'Sample tow truck', registration: 'KL 00 X 0002' }, phone: '+91 90000 00002', position: { ...nearby, updatedAt: now - MINUTE } },
  dispatch: { wave: 1, offersSent: 3, startedAt: now - 30 * MINUTE },
  cancellation: { isAllowed: true, charge: 200 },
  history: [
    { status: 'searching', at: now - 30 * MINUTE, actor: 'customer' },
    { status: 'assigned', at: now - 27 * MINUTE, actor: 'provider' },
    { status: 'in_progress', at: now - 5 * MINUTE, actor: 'provider' },
  ],
  beforePhotoIds: ['photo-2'],
  afterPhotoIds: [],
  complaints: [],
  hasReview: false,
  createdAt: now - 30 * MINUTE,
}
const provider: A.AssistanceProvider = {
  id: 'provider-1',
  contactName: 'Sample provider',
  businessName: 'Sample road service',
  phone: '+91 90000 00002',
  address: 'Sample street 1, Perinthalmanna',
  base: { landmark: 'Sample workshop', pin: nearby },
  radiusKm: 25,
  hours: { isAlwaysOpen: false, opensAt: '08:00', closesAt: '20:00' },
  takesEmergencies: true,
  status: 'verified',
  isSuspended: false,
  isOnline: true,
  skills: [
    { key: 'towing', name: 'Towing', status: 'verified' },
    { key: 'puncture', name: 'Puncture repair', status: 'pending' },
    { key: 'jump_start', name: 'Battery jump-start', status: 'rejected', rejectionReason: 'Sample reason: certificate not readable' },
  ],
  documents,
  requiredDocuments: requirements,
  history: [{ id: 'event-1', subject: 'Towing', status: 'verified', at: now - 10 * DAY }],
  rating: 4.6,
  jobsCompleted: 41,
}
const serviceVehicle: A.AssistanceVehicle = {
  id: 'truck-1', type: 'Flatbed', model: 'Sample tow truck', registration: 'KL 00 X 0002', capacityKg: 4000, canTow: true, towCapacityKg: 3000, equipment: 'Winch, jump starter',
  photos: [], documents, requiredDocuments: requirements, status: 'pending', revision: 1,
}
const offer: A.DispatchOffer = {
  id: 'offer-1', service: { key: 'towing', name: 'Towing' }, description: 'Sample problem: does not start.', area: 'Perinthalmanna', distanceKm: 4.2, distanceKind: 'straight_line', vehicleKind: 'car', isEmergency: true, earnings: 700, expiresAt: now + 10 * MINUTE,
}
const job: A.AssistanceJob = {
  id: request.id, status: 'arrived', service: request.service, vehicle: request.vehicle, description: request.description, location: request.location, destination: request.destination,
  customer: { name: 'Sample customer', phone: '+91 90000 00001' }, isSafe: false, photoIds: ['photo-1'], price: request.price, extras: [], beforePhotoIds: [], afterPhotoIds: [],
  history: request.history, isQuotePending: false, complaints: [], createdAt: request.createdAt,
}
const requestRow: A.AssistanceRow = { id: request.id, status: 'needs_operator', serviceName: 'Towing', area: 'Perinthalmanna', customerName: 'Sample customer', createdAt: request.createdAt }

/* Rental */

const rentPrice: R.RentalQuote['price'] = { kind: 'estimate', lines: [{ label: 'Rent', amount: 4000 }, { label: 'Chauffeur', amount: 1000 }], total: 5000 }
const categories: R.RentalCategory[] = [
  { key: 'suv', name: 'SUV', description: 'Room for a family', seats: '5 to 7' },
  { key: 'tempo_traveller', name: 'Tempo Traveller', description: 'For groups', seats: '12 to 26' },
]
const vehicle: R.RentalVehicleDetails = {
  id: 'rental-1', name: 'Sample SUV', category: { key: 'suv', name: 'SUV' }, seats: 6, luggage: 4, hasAc: true, transmission: 'manual', hasChauffeur: true,
  operator: { id: 'operator-1', name: 'Sample travels', rating: 4.4, isVerified: true, bookings: 60, since: now - 800 * DAY, about: 'Sample text about the operator.' },
  photos: [], rating: 4.5, isAvailable: true, price: rentPrice, year: 2023, fuel: 'diesel', chauffeur: 'Sample chauffeur, speaks Malayalam and English', deposit: 2000, reviews: [review],
  terms: { version: 'sample-1', includedKm: 200, includedHours: 24, extraKm: 14, extraHour: 150, fuelPolicy: 'Included in the price', tollPolicy: 'Paid by the customer', cancellation: ['Free until 24 hours before pickup'], rules: ['No smoking'] },
}
const report1: R.ConditionReport = { odometerKm: 45210, fuelPercent: 80, marks: 'Small scratch on the left door', checklist: ['papers', 'spare_tyre'], photoIds: ['photo-3'], recordedAt: now - DAY }
const booking: R.OperatorBooking = {
  id: 'SRSAMPLE1', status: 'returned', vehicle: { id: 'rental-1', name: 'Sample SUV', registration: 'KL 00 X 0003', category: 'SUV' },
  startsAt: now - DAY, endsAt: now, pickup: { landmark: 'Sample house, Perinthalmanna' }, destination: { landmark: 'Kochi' }, passengers: 4,
  customer: { name: 'Sample customer', phone: '+91 90000 00001' }, operator: { id: 'operator-1', name: 'Sample travels', rating: 4.4, phone: '+91 90000 00003' }, chauffeur: { name: 'Sample chauffeur', phone: '+91 90000 00004' },
  price: { ...rentPrice, kind: 'agreed' }, deposit: { amount: 2000, status: 'held' },
  due: { id: 'due-1', kind: 'extension', rent: 1500, deposit: 0, total: 1500, expiresAt: now + 15 * MINUTE },
  payments: [
    { id: 'pay-1', kind: 'rent', amount: 5000, status: 'paid', createdAt: now - 3 * DAY },
    { id: 'pay-2', kind: 'deposit', amount: 2000, status: 'paid', createdAt: now - 3 * DAY },
  ],
  condition: { pickup: { ...report1, customerAnswer: { isAgreed: true, at: now - DAY } }, return: { ...report1, odometerKm: 45480, recordedAt: now } },
  extensions: [{ id: 'extension-1', endsAt: now + 5 * HOUR, price: { kind: 'quote', lines: [{ label: 'Extra time', amount: 1500 }], total: 1500 }, status: 'approved' }],
  claims: [{ id: 'claim-1', description: 'Sample damage: dent in the rear bumper', amount: 1800, photoIds: ['photo-4'], status: 'submitted', createdAt: now }],
  complaints: [], history: [{ status: 'confirmed', at: now - 3 * DAY, actor: 'provider' }, { status: 'returned', at: now, actor: 'provider' }],
  cancellation: { isAllowed: false, charge: 0 }, reviewed: { operator: false, vehicle: false }, createdAt: now - 4 * DAY, renterStatus: 'verified',
}
const verification: R.RenterVerification = { status: 'unverified', identityFields: ['fullName'], identity: {}, requirements, documents: [] }
const operator: R.RentalOperator = {
  id: 'operator-1', kind: 'business', contactName: 'Sample operator', businessName: 'Sample travels', phone: '+91 90000 00003', address: 'Sample street 2, Malappuram', areas: ['Malappuram', 'Perinthalmanna'],
  status: 'verified', isSuspended: false, documents, requiredDocuments: requirements, history: [{ id: 'event-1', subject: 'Registration', status: 'verified', at: now - 20 * DAY }], rating: 4.4,
}
const fleetVehicle: R.RentalVehicle = {
  id: 'rental-1', category: 'suv', name: 'Sample SUV', registration: 'KL 00 X 0003', year: 2023, seats: 6, luggage: 4, hasAc: true, transmission: 'manual', fuel: 'diesel', hasChauffeur: true,
  photos: [], documents, requiredDocuments: requirements, status: 'draft', revision: 1, hasRates: true,
}
const rates: R.RentalRates = { daily: 4000, packages: [{ name: 'Airport trip', hours: 8, km: 120, price: 3200 }], includedKmPerDay: 200, extraKm: 14, extraHour: 150, chauffeurPerDay: 1000, deposit: 2000 }
const blocks: R.CalendarBlock[] = [
  { id: 'block-1', kind: 'booking', bookingId: 'SRSAMPLE1', startsAt: now + 2 * DAY, endsAt: now + 4 * DAY },
  { id: 'block-2', kind: 'maintenance', startsAt: now + 6 * DAY, endsAt: now + 7 * DAY, note: 'Sample service' },
]
const finance: R.OperatorFinance = {
  bookings: 60, completed: 55, earnings: 180000, pendingSettlement: 5000, depositsHeld: 2000, refunds: 3000, damageClaims: 1800,
  transactions: [{ id: 'pay-1', bookingId: 'SRSAMPLE1', kind: 'rent', amount: 5000, status: 'paid', createdAt: now - 3 * DAY }],
}

const samples = new Map<string, unknown>()
const keyOf = ({ method, path }: { method: string; path: string }) => `${method} ${path}`
/** The type makes sure that a sample has exactly the shape of the contract. */
function add<Output, Payload>(endpoint: Endpoint<Output, Payload>, data: Output) {
  samples.set(keyOf(endpoint), data)
}

add(customerApi.services, services)
add(customerApi.vehicles, [customerVehicle])
add(customerApi.addVehicle, customerVehicle)
add(customerApi.estimate, estimate)
add(customerApi.requests, pageOf([request]))
add(customerApi.create, request)
add(customerApi.request, request)
add(providerApi.profile, provider)
add(providerApi.skills, services.map(({ key, name }) => ({ key, name })))
add(providerApi.dashboard, { offers: 1, activeJobId: request.id, completed: 41, earningsThisMonth: 12000 })
add(providerApi.vehicles, [serviceVehicle])
add(providerApi.addVehicle, serviceVehicle)
add(providerApi.offers, [offer, { ...offer, id: 'offer-2', isEmergency: false, earnings: undefined }])
add(providerApi.acceptOffer, job)
add(providerApi.jobs, pageOf([job]))
add(providerApi.job, job)
add(providerApi.earnings, { today: 700, month: 12000, total: 90000, jobs: [{ id: request.id, service: 'Towing', amount: 700, completedAt: now - DAY }] })
add(providerApi.reviews, pageOf([review]))
add(adminApi.stats, { total: 120, active: 4, unassigned: 1, escalated: 1, completed: 100, cancelled: 15, providersOnline: 6, providersToCheck: 2, openComplaints: 1 })
add(adminApi.board, {
  requests: [
    { ...requestRow, pin, wave: 3, offersSent: 9, offersDeclined: 4, failure: 'Nobody accepted in three rounds' },
    { ...requestRow, id: 'SASAMPLE2', status: 'searching', pin: nearby, wave: 1, offersSent: 3, offersDeclined: 0, offerExpiresAt: now + 5 * MINUTE },
  ],
  providers: [{ id: 'provider-1', name: 'Sample provider', skills: ['Towing'], isBusy: false, position: { ...nearby, updatedAt: now - MINUTE } }],
})
add(adminApi.requests, pageOf([requestRow]))
add(adminApi.request, {
  ...request,
  customer: { id: 'user-1', name: 'Sample customer', phone: '+91 90000 00001' },
  offers: [{ id: 'offer-1', providerId: 'provider-1', providerName: 'Sample provider', wave: 1, status: 'accepted', sentAt: now - 29 * MINUTE }],
})
add(adminApi.providers, pageOf([{ id: 'provider-1', name: 'Sample provider', businessName: 'Sample road service', area: 'Perinthalmanna', status: 'pending', isSuspended: false, isOnline: false, skillsToCheck: 1 }]))
add(adminApi.provider, { ...provider, vehicles: [serviceVehicle], performance: { offersReceived: 60, offersAccepted: 45, cancelled: 2, averageArrivalMinutes: 24 } })
add(adminApi.services, services.map(({ key, name, description, vehicleKinds, needsDestination }) => ({ key, name, description, vehicleKinds, needsDestination, isActive: true, pricing: key === 'towing' ? { callOut: 500, includedKm: 5, perKm: 25, serviceCharge: 0, nightCharge: 200 } : null })))
add(adminApi.areas, [{ id: 'area-1', name: 'Perinthalmanna', isActive: true, providersReady: 6 }])
add(adminApi.settings, {
  dispatch: { offerSeconds: 45, providersPerWave: 3, startRadiusKm: 5, maxRadiusKm: 30, maxWaves: 3 },
  cancellation: { freeMinutesAfterAssignment: 5, chargeAfterDeparture: 100, chargeAfterArrival: 200 },
})
add(adminApi.complaints, pageOf([complaint]))
add(adminApi.refunds, pageOf([{ id: 'refund-1', requestId: request.id, customerName: 'Sample customer', amount: 200, reason: 'Sample reason', status: 'requested', createdAt: now - DAY }]))
add(adminApi.audit, pageOf([audit]))
add(adminApi.report, report)

add(renterApi.categories, categories)
add(renterApi.search, pageOf<R.RentalListing>([vehicle, { ...vehicle, id: 'rental-2', name: 'Sample car without chauffeur', hasChauffeur: false }]))
add(renterApi.vehicle, vehicle)
add(renterApi.quote, { id: 'quote-1', isAvailable: true, price: { ...rentPrice, kind: 'quote' }, deposit: 2000, notes: ['Tolls are extra.'], expiresAt: now + 15 * MINUTE })
add(renterApi.book, booking)
add(renterApi.bookings, pageOf<R.RentalBooking>([booking]))
add(renterApi.booking, booking)
add(renterApi.checkExtension, { isAvailable: true, price: { kind: 'quote', lines: [{ label: 'Extra time', amount: 1500 }], total: 1500 } })
add(renterApi.verification, verification)
add(operatorApi.profile, operator)
add(operatorApi.vehicles, [fleetVehicle])
add(operatorApi.addVehicle, fleetVehicle)
add(operatorApi.rates, rates)
add(operatorApi.blocks, blocks)
add(operatorApi.bookings, pageOf([booking]))
add(operatorApi.booking, booking)
add(operatorApi.finance, finance)
add(rentalAdminApi.stats, { operators: 12, verifiedOperators: 9, operatorsToCheck: 2, rentersToCheck: 3, vehicles: 30, vehiclesToCheck: 4, papersExpiring: 1, activeBookings: 5, upcomingBookings: 8, overdueBookings: 1, cancelledBookings: 6, openClaims: 1, openComplaints: 1, revenue: 420000, commission: 42000, transactions: 96 })
add(rentalAdminApi.operators, pageOf([{ id: 'operator-1', name: 'Sample operator', businessName: 'Sample travels', kind: 'business', status: 'pending', isSuspended: false, vehicles: 1 }]))
add(rentalAdminApi.operator, { ...operator, vehicles: [fleetVehicle] })
add(rentalAdminApi.vehicles, pageOf([{ id: 'rental-1', name: 'Sample SUV', registration: 'KL 00 X 0003', operatorName: 'Sample travels', status: 'pending', nextExpiry: addDays(today(), 12) }]))
add(rentalAdminApi.vehicle, { ...fleetVehicle, status: 'pending', operator: { id: 'operator-1', name: 'Sample travels' }, rates })
add(rentalAdminApi.renters, pageOf([{ id: 'user-1', name: 'Sample customer', status: 'pending', submittedAt: now - DAY }]))
add(rentalAdminApi.renter, { ...verification, status: 'pending', identity: { fullName: 'Sample customer' }, documents, id: 'user-1', name: 'Sample customer', phone: '+91 90000 00001' })
add(rentalAdminApi.bookings, pageOf([{ id: 'SRSAMPLE1', status: 'returned', vehicleName: 'Sample SUV', customerName: 'Sample customer', operatorName: 'Sample travels', startsAt: now - DAY, endsAt: now, total: 5000, paymentStatus: 'paid' }]))
add(rentalAdminApi.booking, booking)
add(rentalAdminApi.claims, pageOf([{ id: 'claim-1', bookingId: 'SRSAMPLE1', operatorName: 'Sample travels', customerName: 'Sample customer', amount: 1800, status: 'contested', createdAt: now }]))
add(rentalAdminApi.payments, pageOf([{ id: 'pay-1', bookingId: 'SRSAMPLE1', customerName: 'Sample customer', kind: 'rent', amount: 5000, status: 'paid', createdAt: now - 3 * DAY }]))
add(rentalAdminApi.refunds, pageOf([{ id: 'refund-1', bookingId: 'SRSAMPLE1', customerName: 'Sample customer', amount: 1000, reason: 'Sample reason', status: 'requested', createdAt: now - DAY }]))
add(rentalAdminApi.complaints, pageOf([{ ...complaint, reference: 'SRSAMPLE1' }]))
add(rentalAdminApi.categories, categories.map((category) => ({ ...category, isActive: true })))
add(rentalAdminApi.settings, {
  terms: 'Sample terms. The real text comes from a lawyer.',
  cancellation: { freeHoursBefore: 24, laterChargePercent: 50, noShowChargePercent: 100 },
  commissionPercent: 10,
  booking: { minNoticeHours: 6, maxDays: 30, paymentMinutes: 15, turnaroundMinutes: 60 },
  renterDocuments: requirements,
})
add(rentalAdminApi.audit, pageOf([audit]))
add(rentalAdminApi.report, report)

export const hasSample = (endpoint: { method: string; path: string }) => samples.has(keyOf(endpoint))

/** Changes without a sample succeed and answer with nothing. */
export const answerWithSample = (key: string): unknown => structuredClone(samples.get(key))
