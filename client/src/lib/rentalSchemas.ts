import { z } from 'zod'
import type { FormField } from '@/components/service/SchemaForm'
import { CHECKLIST, FUELS, TRANSMISSIONS } from '@/lib/rental'
import {
  choice,
  optionalText,
  phone,
  registration,
  requiredText,
  rupees,
  wholeNumber,
} from '@/lib/serviceSchemas'

/** Checks a start and an end. The API adds the notice and the longest rental from its settings. */
const period = z
  .object({
    startsAt: z.number({ error: 'Choose when it starts' }),
    endsAt: z.number({ error: 'Choose when it ends' }),
  })
  .superRefine(({ startsAt, endsAt }, context) => {
    if (startsAt <= Date.now()) context.addIssue({ code: 'custom', path: ['startsAt'], message: 'Choose a time in the future' })
    if (endsAt <= startsAt) context.addIssue({ code: 'custom', path: ['endsAt'], message: 'Must be after the start' })
  })

export const tripPeriodSchema = period
export const PERIOD_FIELDS: FormField[] = [
  { name: 'startsAt', label: 'Pickup', type: 'datetime', isHalf: true },
  { name: 'endsAt', label: 'Return', type: 'datetime', isHalf: true },
]

export const searchSchema = z
  .object({
    pickup: requiredText('Enter where you want to start', 120),
    destination: optionalText(120),
    passengers: wholeNumber('Enter 1 to 60', 1, 60),
    category: z.string().optional(),
  })
  .and(period)
export const SEARCH_FIELDS: FormField[] = [
  { name: 'pickup', label: 'Pickup place', placeholder: 'For example, Perinthalmanna', maxLength: 120, isHalf: true },
  { name: 'destination', label: 'Destination (optional)', maxLength: 120, isHalf: true },
  ...PERIOD_FIELDS,
  { name: 'passengers', label: 'Passengers', type: 'number', min: 1, max: 60, isHalf: true },
]

export const filterSchema = z.object({
  category: z.string().optional(),
  passengers: wholeNumber('Enter 1 to 60', 1, 60),
  maxPrice: rupees().optional(),
  transmission: z.string().optional(),
  minRating: z.string().optional(),
  hasAc: z.boolean(),
  onlyAvailable: z.boolean(),
})

export const tripSchema = z.object({
  passengers: wholeNumber('Enter the number of passengers', 1, 60),
  notes: optionalText(500),
})
export const customerSchema = z.object({
  name: requiredText('Enter your name', 80),
  phone,
  email: z.email('Enter a valid email address').optional(),
})
export const CUSTOMER_FIELDS: FormField[] = [
  { name: 'name', label: 'Name', maxLength: 80 },
  { name: 'phone', label: 'Mobile number', type: 'tel', hint: 'The operator sees it once the booking is confirmed' },
  { name: 'email', label: 'Email (optional)', type: 'email' },
]

export const extensionSchema = z.object({ endsAt: z.number({ error: 'Choose a new return time' }) })
export const answerSchema = z.object({ response: requiredText('Say what you do not agree with', 1000, 5) })
export const objectionSchema = z.object({ comment: requiredText('Say what is not right', 1000, 5) })

/* Operator */

const isBusiness = (values: Record<string, unknown>) => values.kind === 'business'
export const operatorSchema = z
  .object({
    kind: z.enum(['individual', 'business'], { error: 'Choose one' }),
    contactName: requiredText('Enter your name', 80),
    businessName: optionalText(80),
    phone,
    email: z.email('Enter a valid email address').optional(),
    address: requiredText('Enter the full address', 300, 5),
    areas: z
      .string({ error: 'Enter at least one town or district' })
      .transform((value) => value.split(',').map((area) => area.trim()).filter(Boolean))
      .pipe(z.array(z.string().max(60)).min(1, 'Enter at least one town or district').max(20)),
    about: optionalText(500),
  })
  .refine(({ kind, businessName }) => kind === 'individual' || businessName, {
    path: ['businessName'],
    message: 'Enter the business name',
  })
export const OPERATOR_FIELDS: FormField[] = [
  { name: 'kind', label: 'You register as', type: 'select', options: [
    { value: 'individual', label: 'An individual operator' },
    { value: 'business', label: 'A business' },
  ] },
  { name: 'businessName', label: 'Business name', maxLength: 80, showIf: isBusiness },
  { name: 'contactName', label: 'Contact person', maxLength: 80 },
  { name: 'phone', label: 'Mobile number', type: 'tel', isHalf: true },
  { name: 'email', label: 'Email (optional)', type: 'email', isHalf: true },
  { name: 'address', label: 'Address', type: 'textarea', maxLength: 300 },
  { name: 'areas', label: 'Where you operate', hint: 'Towns or districts with commas between them' },
  { name: 'about', label: 'About you (optional)', type: 'textarea', maxLength: 500 },
]

export const rentalVehicleSchema = z.object({
  category: choice('Choose a category'),
  name: requiredText('Enter the make and model', 60),
  registration,
  year: wholeNumber('Enter the year it was made', 1980, new Date().getFullYear() + 1),
  seats: wholeNumber('Enter 1 to 60 seats for passengers', 1, 60),
  luggage: wholeNumber('Enter the number of bags', 0, 60),
  transmission: z.enum(['manual', 'automatic'], { error: 'Choose one' }),
  fuel: z.enum(['petrol', 'diesel', 'cng', 'electric', 'hybrid'], { error: 'Choose one' }),
  hasAc: z.boolean(),
  hasChauffeur: z.boolean(),
  chauffeur: optionalText(300),
  description: optionalText(1000),
})
export const RENTAL_VEHICLE_FIELDS: FormField[] = [
  { name: 'name', label: 'Make and model', maxLength: 60 },
  { name: 'registration', label: 'Number plate', hint: 'Must be registered for commercial use', isHalf: true },
  { name: 'year', label: 'Year', type: 'number', isHalf: true },
  { name: 'seats', label: 'Seats for passengers', type: 'number', isHalf: true },
  { name: 'luggage', label: 'Bags it can carry', type: 'number', isHalf: true },
  { name: 'transmission', label: 'Gearbox', type: 'select', options: TRANSMISSIONS, isHalf: true },
  { name: 'fuel', label: 'Fuel', type: 'select', options: FUELS, isHalf: true },
  { name: 'hasAc', label: 'Air conditioning', type: 'switch' },
  { name: 'hasChauffeur', label: 'Comes with a chauffeur', type: 'switch', hint: 'Customers can only book vehicles with a chauffeur' },
  { name: 'chauffeur', label: 'About the chauffeur (optional)', type: 'textarea', maxLength: 300, showIf: ({ hasChauffeur }) => Boolean(hasChauffeur) },
  { name: 'description', label: 'Description (optional)', type: 'textarea', maxLength: 1000 },
]

export const ratesSchema = z
  .object({
    hourly: rupees().optional(),
    daily: rupees().optional(),
    weekly: rupees().optional(),
    includedKmPerDay: wholeNumber('Enter the kilometres', 0, 5000),
    extraKm: z.number({ error: 'Enter a price' }).min(0, 'Enter a price').max(10_000),
    extraHour: rupees(),
    chauffeurPerDay: rupees('Enter the charge, or 0'),
    deposit: rupees('Enter the deposit, or 0'),
  })
  .refine(({ hourly, daily, weekly }) => hourly || daily || weekly, {
    path: ['daily'],
    message: 'Enter at least one rate',
  })
export const RATES_FIELDS: FormField[] = [
  { name: 'hourly', label: '₹ an hour (optional)', type: 'number', isHalf: true },
  { name: 'daily', label: '₹ a day (optional)', type: 'number', isHalf: true },
  { name: 'weekly', label: '₹ a week (optional)', type: 'number', isHalf: true },
  { name: 'chauffeurPerDay', label: 'Chauffeur, ₹ a day', type: 'number', isHalf: true },
  { name: 'includedKmPerDay', label: 'Kilometres included a day', type: 'number', isHalf: true },
  { name: 'extraKm', label: '₹ for each further km', type: 'number', isHalf: true },
  { name: 'extraHour', label: '₹ for each further hour', type: 'number', isHalf: true },
  { name: 'deposit', label: 'Deposit in ₹', type: 'number', isHalf: true },
]
export const packageSchema = z.object({
  name: requiredText('Enter a name', 60),
  hours: wholeNumber('Enter the hours', 1, 720),
  km: wholeNumber('Enter the kilometres', 1, 20_000),
  price: rupees().refine((value) => value > 0, 'Enter a price'),
})
export const PACKAGE_FIELDS: FormField[] = [
  { name: 'name', label: 'Name', placeholder: 'For example, airport trip', maxLength: 60 },
  { name: 'hours', label: 'Hours', type: 'number', isHalf: true },
  { name: 'km', label: 'Kilometres', type: 'number', isHalf: true },
  { name: 'price', label: 'Price in ₹', type: 'number' },
]

export const blockSchema = z
  .object({ kind: z.enum(['maintenance', 'manual'], { error: 'Choose a reason' }), note: optionalText(200) })
  .and(period)
export const BLOCK_FIELDS: FormField[] = [
  { name: 'kind', label: 'Reason', type: 'select', options: [
    { value: 'maintenance', label: 'Maintenance' },
    { value: 'manual', label: 'Not available' },
  ] },
  { name: 'startsAt', label: 'From', type: 'datetime', isHalf: true },
  { name: 'endsAt', label: 'Until', type: 'datetime', isHalf: true },
  { name: 'note', label: 'Note for yourself (optional)', maxLength: 200 },
]

export const approveSchema = z.object({ chauffeurName: requiredText('Enter the name', 80), chauffeurPhone: phone })
export const APPROVE_FIELDS: FormField[] = [
  { name: 'chauffeurName', label: 'Chauffeur', maxLength: 80 },
  { name: 'chauffeurPhone', label: 'Chauffeur’s mobile number', type: 'tel' },
]
export const conditionSchema = z.object({
  odometerKm: wholeNumber('Enter the kilometres shown', 0, 2_000_000),
  fuelPercent: wholeNumber('Enter 0 to 100', 0, 100),
  marks: optionalText(1000),
  checklist: z.array(z.string()),
})
export const CONDITION_FIELDS: FormField[] = [
  { name: 'odometerKm', label: 'Odometer in km', type: 'number', isHalf: true },
  { name: 'fuelPercent', label: 'Fuel or charge in %', type: 'number', min: 0, max: 100, isHalf: true },
  { name: 'marks', label: 'Damage you can see (optional)', type: 'textarea', maxLength: 1000 },
  { name: 'checklist', label: 'Checked', type: 'multi', options: CHECKLIST },
]
export const claimSchema = z.object({
  description: requiredText('Describe the damage in at least 10 characters', 2000, 10),
  amount: rupees().refine((value) => value > 0, 'Enter an amount'),
})
export const CLAIM_FIELDS: FormField[] = [
  { name: 'description', label: 'What is damaged?', type: 'textarea', maxLength: 2000 },
  { name: 'amount', label: 'Cost of the repair in ₹', type: 'number' },
]

/* Admin */

export const claimDecisionSchema = z.object({
  amount: rupees('Enter the amount to keep, or 0'),
  reason: requiredText('Explain the decision', 1000, 5),
})
export const categorySchema = z.object({
  name: requiredText('Enter a name', 60),
  description: requiredText('Describe it', 200),
  seats: requiredText('Enter the seats, such as 4 to 6', 20, 1),
  isActive: z.boolean(),
})
export const CATEGORY_FIELDS: FormField[] = [
  { name: 'name', label: 'Name', maxLength: 60 },
  { name: 'description', label: 'Description', type: 'textarea', maxLength: 200 },
  { name: 'seats', label: 'Seats', placeholder: '4 to 6', maxLength: 20 },
  { name: 'isActive', label: 'Shown to customers', type: 'switch' },
]
const percent = wholeNumber('Enter 0 to 100', 0, 100)
export const rentalSettingsSchema = z.object({
  terms: requiredText('Enter the terms', 20_000, 20),
  cancellation: z.object({
    freeHoursBefore: wholeNumber('Enter the hours', 0, 720),
    laterChargePercent: percent,
    noShowChargePercent: percent,
  }),
  commissionPercent: z.number({ error: 'Enter 0 to 100' }).min(0).max(100),
  booking: z.object({
    minNoticeHours: wholeNumber('Enter the hours', 0, 720),
    maxDays: wholeNumber('Enter the days', 1, 365),
    paymentMinutes: wholeNumber('Enter the minutes', 1, 1440),
    turnaroundMinutes: wholeNumber('Enter the minutes', 0, 1440),
  }),
})
export const RENTAL_SETTINGS_FIELDS: FormField[] = [
  { name: 'terms', label: 'Rental terms', type: 'textarea', maxLength: 20_000 },
  { name: 'cancellation.freeHoursBefore', label: 'Free until, in hours before pickup', type: 'number', isHalf: true, heading: 'Cancellation' },
  { name: 'cancellation.laterChargePercent', label: 'Later, % of the rent', type: 'number', isHalf: true },
  { name: 'cancellation.noShowChargePercent', label: 'Did not come, % of the rent', type: 'number', isHalf: true },
  { name: 'commissionPercent', label: 'SeatGo commission in %', type: 'number', isHalf: true },
  { name: 'booking.minNoticeHours', label: 'Shortest notice in hours', type: 'number', isHalf: true, heading: 'Booking' },
  { name: 'booking.maxDays', label: 'Longest rental in days', type: 'number', isHalf: true },
  { name: 'booking.paymentMinutes', label: 'Time to pay, in minutes', type: 'number', isHalf: true },
  { name: 'booking.turnaroundMinutes', label: 'Gap between rentals, in minutes', type: 'number', isHalf: true },
]
export const requirementSchema = z.object({
  kind: z.string({ error: 'Enter a key' }).regex(/^[a-z][a-z_]{2,39}$/, 'Use small letters and _'),
  label: requiredText('Enter a name', 60),
  description: optionalText(200),
  isRequired: z.boolean(),
  needsExpiry: z.boolean(),
})
