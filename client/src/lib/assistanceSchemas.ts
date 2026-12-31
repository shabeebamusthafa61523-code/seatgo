import { z } from 'zod'
import type { FormField } from '@/components/service/SchemaForm'
import { VEHICLE_KIND_OPTIONS } from '@/lib/assistance'
import {

  optionalText,
  phone,
  registration,
  requiredText,
  rupees,
  wholeNumber,
} from '@/lib/serviceSchemas'

const kinds = ['two_wheeler', 'auto', 'car', 'suv', 'van', 'bus', 'truck'] as const

export const customerVehicleSchema = z.object({
  kind: z.enum(kinds, { error: 'Choose the kind of vehicle' }),
  model: requiredText('Enter the make and model', 60),
  registration,
  colour: optionalText(30),
})
export const CUSTOMER_VEHICLE_FIELDS: FormField[] = [
  { name: 'kind', label: 'Kind of vehicle', type: 'select', options: VEHICLE_KIND_OPTIONS },
  { name: 'model', label: 'Make and model', placeholder: 'For example, Maruti Swift', maxLength: 60 },
  { name: 'registration', label: 'Number plate', placeholder: 'KL 53 M 4182', isHalf: true },
  { name: 'colour', label: 'Colour (optional)', maxLength: 30, isHalf: true },
]

export const problemSchema = z.object({
  description: requiredText('Describe the problem in at least 5 characters', 500, 5),
  isSafe: z.enum(['yes', 'no'], { error: 'Tell us whether you are in a safe place' }),
})
export const contactSchema = z.object({
  name: requiredText('Enter a name', 80),
  phone,
  alternatePhone: phone.optional(),
})

const time = z.string({ error: 'Enter a time' }).regex(/^\d{2}:\d{2}$/, 'Enter a time')
export const providerSchema = z.object({
  contactName: requiredText('Enter your name', 80),
  businessName: optionalText(80),
  phone,
  email: z.email('Enter a valid email address').optional(),
  address: requiredText('Enter the full address', 300, 5),
  radiusKm: wholeNumber('Enter 1 to 200 km', 1, 200),
  hours: z.object({
    isAlwaysOpen: z.boolean(),
    opensAt: time.optional(),
    closesAt: time.optional(),
  }),
  takesEmergencies: z.boolean(),
}).superRefine(({ hours }, context) => {
  if (hours.isAlwaysOpen) return
  if (!hours.opensAt) context.addIssue({ code: 'custom', path: ['hours', 'opensAt'], message: 'Enter when you start' })
  if (!hours.closesAt) context.addIssue({ code: 'custom', path: ['hours', 'closesAt'], message: 'Enter when you stop' })
  if (hours.opensAt && hours.opensAt === hours.closesAt) {
    context.addIssue({ code: 'custom', path: ['hours', 'closesAt'], message: 'Start and end cannot be the same' })
  }
})
const hasHours = (values: Record<string, unknown>) => !values['hours.isAlwaysOpen']
export const PROVIDER_FIELDS: FormField[] = [
  { name: 'contactName', label: 'Your name', maxLength: 80, isHalf: true },
  { name: 'businessName', label: 'Business name (optional)', maxLength: 80, isHalf: true },
  { name: 'phone', label: 'Mobile number', type: 'tel', isHalf: true },
  { name: 'email', label: 'Email (optional)', type: 'email', isHalf: true },
  { name: 'address', label: 'Business address', type: 'textarea', maxLength: 300 },
  { name: 'hours.isAlwaysOpen', label: 'Open day and night', type: 'switch', hint: 'Turn off to set working hours', heading: 'Working hours' },
  { name: 'hours.opensAt', label: 'From', type: 'time', isHalf: true, showIf: hasHours },
  { name: 'hours.closesAt', label: 'Until', type: 'time', isHalf: true, showIf: hasHours },
  { name: 'takesEmergencies', label: 'Take emergency calls', type: 'switch', hint: 'You also get urgent requests outside your hours' },
  { name: 'radiusKm', label: 'How far you travel, in km', type: 'number', min: 1, max: 200, heading: 'Where you work' },
]

export const serviceVehicleSchema = z.object({
  type: requiredText('Enter the type of vehicle', 60),
  model: requiredText('Enter the model', 60),
  registration,
  capacityKg: wholeNumber('Enter the capacity in kg', 1, 100_000).optional(),
  canTow: z.boolean(),
  towCapacityKg: wholeNumber('Enter the towing capacity in kg', 1, 100_000).optional(),
  equipment: optionalText(500),
}).refine(({ canTow, towCapacityKg }) => !canTow || towCapacityKg, {
  path: ['towCapacityKg'],
  message: 'Enter the towing capacity',
})
export const SERVICE_VEHICLE_FIELDS: FormField[] = [
  { name: 'type', label: 'Type of vehicle', placeholder: 'For example, flatbed tow truck', maxLength: 60 },
  { name: 'model', label: 'Model', maxLength: 60, isHalf: true },
  { name: 'registration', label: 'Number plate', placeholder: 'KL 53 M 4182', isHalf: true },
  { name: 'capacityKg', label: 'Load capacity in kg (optional)', type: 'number' },
  { name: 'canTow', label: 'Can tow vehicles', type: 'switch', hint: 'Needed for the towing skill' },
  { name: 'towCapacityKg', label: 'Towing capacity in kg', type: 'number', showIf: ({ canTow }) => Boolean(canTow) },
  { name: 'equipment', label: 'Equipment (optional)', type: 'textarea', placeholder: 'For example, winch, air compressor, jump starter', maxLength: 500 },
]

/** One charge with its reason. A second line keeps parts apart from work. */
export const chargeSchema = z.object({
  reason: requiredText('Say what it is for', 300, 5),
  work: rupees('Enter the cost of the work, or 0'),
  parts: rupees('Enter the cost of the parts, or 0'),
}).refine(({ work, parts }) => work + parts > 0, { path: ['work'], message: 'Enter an amount' })
export const CHARGE_FIELDS: FormField[] = [
  { name: 'reason', label: 'What it is for', type: 'textarea', maxLength: 300 },
  { name: 'work', label: 'Work in ₹', type: 'number', isHalf: true },
  { name: 'parts', label: 'Parts in ₹', type: 'number', isHalf: true },
]
export const toLines = ({ work, parts }: { work: number; parts: number }) =>
  [
    { label: 'Work', amount: work },
    { label: 'Parts', amount: parts },
  ].filter(({ amount }) => amount > 0)

export const startCodeSchema = z.object({
  startCode: z.string({ error: 'Enter the code' }).regex(/^\d{4,6}$/, 'Enter the code the customer sees'),
})

export const adminServiceSchema = z.object({
  name: requiredText('Enter a name', 60),
  description: requiredText('Describe the service', 300, 5),
  vehicleKinds: z.array(z.enum(kinds)).min(1, 'Choose at least one kind'),
  needsDestination: z.boolean(),
  isActive: z.boolean(),
  hasPrice: z.boolean(),
  pricing: z
    .object({
      callOut: rupees('Enter the call-out charge'),
      includedKm: z.number({ error: 'Enter a distance' }).min(0).max(500),
      perKm: z.number({ error: 'Enter a price per km' }).min(0).max(10_000),
      serviceCharge: rupees('Enter the service charge'),
      nightCharge: rupees('Enter the night charge, or 0'),
    })
    .optional(),
})
const hasPrice = (values: Record<string, unknown>) => Boolean(values.hasPrice)
export const ADMIN_SERVICE_FIELDS: FormField[] = [
  { name: 'name', label: 'Name', maxLength: 60 },
  { name: 'description', label: 'Description', type: 'textarea', maxLength: 300 },
  { name: 'vehicleKinds', label: 'Suitable vehicles', type: 'multi', options: VEHICLE_KIND_OPTIONS },
  { name: 'needsDestination', label: 'Needs a destination', type: 'switch', hint: 'For towing' },
  { name: 'isActive', label: 'Offered to customers', type: 'switch', hint: 'Turn off to hide it' },
  { name: 'hasPrice', label: 'Set a price', type: 'switch', hint: 'When off, providers send quotes', heading: 'Price' },
  { name: 'pricing.callOut', label: 'Call-out charge in ₹', type: 'number', isHalf: true, showIf: hasPrice },
  { name: 'pricing.serviceCharge', label: 'Service charge in ₹', type: 'number', isHalf: true, showIf: hasPrice },
  { name: 'pricing.includedKm', label: 'Kilometres included', type: 'number', isHalf: true, showIf: hasPrice },
  { name: 'pricing.perKm', label: '₹ for each further km', type: 'number', isHalf: true, showIf: hasPrice },
  { name: 'pricing.nightCharge', label: 'Extra at night in ₹', type: 'number', isHalf: true, showIf: hasPrice },
]

export const settingsSchema = z.object({
  dispatch: z.object({
    offerSeconds: wholeNumber('Enter 10 to 600 seconds', 10, 600),
    providersPerWave: wholeNumber('Enter 1 to 50', 1, 50),
    startRadiusKm: wholeNumber('Enter 1 to 200 km', 1, 200),
    maxRadiusKm: wholeNumber('Enter 1 to 500 km', 1, 500),
    maxWaves: wholeNumber('Enter 1 to 20', 1, 20),
  }),
  cancellation: z.object({
    freeMinutesAfterAssignment: wholeNumber('Enter 0 to 120 minutes', 0, 120),
    chargeAfterDeparture: rupees(),
    chargeAfterArrival: rupees(),
  }),
  supportPhone: optionalText(20),
}).refine(({ dispatch }) => dispatch.maxRadiusKm >= dispatch.startRadiusKm, {
  path: ['dispatch', 'maxRadiusKm'],
  message: 'Must be at least the starting distance',
})
export const SETTINGS_FIELDS: FormField[] = [
  { name: 'dispatch.offerSeconds', label: 'Time to answer an offer, in seconds', type: 'number', isHalf: true, heading: 'Dispatch' },
  { name: 'dispatch.providersPerWave', label: 'Providers asked at once', type: 'number', isHalf: true },
  { name: 'dispatch.startRadiusKm', label: 'Starting distance in km', type: 'number', isHalf: true },
  { name: 'dispatch.maxRadiusKm', label: 'Largest distance in km', type: 'number', isHalf: true },
  { name: 'dispatch.maxWaves', label: 'Rounds before staff step in', type: 'number', isHalf: true },
  { name: 'cancellation.freeMinutesAfterAssignment', label: 'Free minutes after assignment', type: 'number', isHalf: true, heading: 'Cancellation by customers' },
  { name: 'cancellation.chargeAfterDeparture', label: 'Charge once the provider has left, in ₹', type: 'number', isHalf: true },
  { name: 'cancellation.chargeAfterArrival', label: 'Charge once the provider has arrived, in ₹', type: 'number', isHalf: true },
  { name: 'supportPhone', label: 'SeatGo support number (optional)', type: 'tel', heading: 'Support' },
]
