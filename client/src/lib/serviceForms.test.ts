import { describe, expect, it } from 'vitest'
import { providerSchema, serviceVehicleSchema, settingsSchema } from '@/lib/assistanceSchemas'
import { formatPeriod, formatRemaining, fromDateTimeInput, toDateTimeInput } from '@/lib/dateTime'
import { findConflict } from '@/lib/rental'
import { getBlockOn, getMonthDays, shiftMonth } from '@/lib/rentalCalendar'
import { blockSchema, operatorSchema, ratesSchema } from '@/lib/rentalSchemas'
import { isComplete, readSearch, toParams } from '@/lib/rentalSearch'
import { phone, registration } from '@/lib/serviceSchemas'
import type { CalendarBlock } from '@/types/rental'

const errorsOf = (result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) =>
  result.error?.issues.map(({ path }) => path.join('.')) ?? []

describe('form rules', () => {
  it('accepts common ways to write a phone number and a number plate', () => {
    expect(phone.parse('+91 98765-43210')).toBe('+919876543210')
    expect(phone.safeParse('1234567890').success).toBe(false)
    expect(registration.parse('kl 53-m 4182')).toBe('KL53M4182')
    expect(registration.safeParse('hello').success).toBe(false)
  })

  it('asks for hours unless a provider is always open', () => {
    const provider = { contactName: 'Test', phone: '9876543210', address: 'Main street 1', radiusKm: 20, takesEmergencies: true }
    expect(errorsOf(providerSchema.safeParse({ ...provider, hours: { isAlwaysOpen: false } }))).toEqual(['hours.opensAt', 'hours.closesAt'])
    expect(providerSchema.safeParse({ ...provider, hours: { isAlwaysOpen: true } }).success).toBe(true)
  })

  it('asks for the towing capacity of a tow truck', () => {
    const truck = { type: 'Flatbed', model: 'Test', registration: 'KL53M4182' }
    expect(errorsOf(serviceVehicleSchema.safeParse({ ...truck, canTow: true }))).toEqual(['towCapacityKg'])
    expect(serviceVehicleSchema.safeParse({ ...truck, canTow: false }).success).toBe(true)
  })

  it('refuses a largest distance below the first one', () => {
    const settings = {
      dispatch: { offerSeconds: 45, providersPerWave: 3, startRadiusKm: 20, maxRadiusKm: 10, maxWaves: 3 },
      cancellation: { freeMinutesAfterAssignment: 5, chargeAfterDeparture: 0, chargeAfterArrival: 0 },
    }
    expect(errorsOf(settingsSchema.safeParse(settings))).toEqual(['dispatch.maxRadiusKm'])
  })

  it('checks operators, prices and blocked times', () => {
    const operator = { contactName: 'Test', phone: '9876543210', address: 'Main street 1', areas: 'Kochi, , Thrissur ' }
    expect(operatorSchema.parse({ ...operator, kind: 'individual' }).areas).toEqual(['Kochi', 'Thrissur'])
    expect(errorsOf(operatorSchema.safeParse({ ...operator, kind: 'business' }))).toEqual(['businessName'])
    const rates = { includedKmPerDay: 200, extraKm: 14.5, extraHour: 100, chauffeurPerDay: 0, deposit: 0 }
    expect(errorsOf(ratesSchema.safeParse(rates))).toEqual(['daily'])
    expect(ratesSchema.safeParse({ ...rates, weekly: 9000 }).success).toBe(true)
    expect(errorsOf(blockSchema.safeParse({ kind: 'manual', startsAt: 1, endsAt: 1 }))).toEqual(['startsAt', 'endsAt'])
  })
})

describe('dates', () => {
  it('reads and writes Indian time, wherever the device is', () => {
    expect(fromDateTimeInput('2027-01-05T10:30')).toBe(Date.UTC(2027, 0, 5, 5, 0))
    expect(toDateTimeInput(Date.UTC(2027, 0, 5, 20, 0))).toBe('2027-01-06T01:30')
  })

  it('describes times left and periods', () => {
    expect(formatRemaining(65_000)).toBe('1:05')
    expect(formatRemaining(-5)).toBe('0:00')
    expect(formatPeriod(0, 26 * 3_600_000)).toBe('1 day 2 hours')
  })
})

describe('calendar', () => {
  const block = (startsAt: number, endsAt: number, kind: CalendarBlock['kind'] = 'manual') => ({ id: String(startsAt), kind, startsAt, endsAt })

  it('finds overlaps but allows one after another', () => {
    const blocks = [block(10, 20)]
    expect(findConflict(blocks, { startsAt: 20, endsAt: 30 })).toBeUndefined()
    expect(findConflict(blocks, { startsAt: 0, endsAt: 10 })).toBeUndefined()
    expect(findConflict(blocks, { startsAt: 19, endsAt: 30 })).toBe(blocks[0])
    expect(findConflict(blocks, { startsAt: 0, endsAt: 50 })).toBe(blocks[0])
  })

  it('knows its months, also across a year', () => {
    expect(shiftMonth('2027-01', -1)).toBe('2026-12')
    expect(getMonthDays('2028-02').days).toHaveLength(29)
    // 1 January 2027 is a Friday.
    expect(getMonthDays('2027-01').offset).toBe(4)
  })

  it('shows a booking before other things on the same day', () => {
    const day = Date.parse('2027-01-05T00:00:00+05:30')
    const blocks = [block(day, day + 1000), block(day + 2000, day + 3000, 'booking')]
    expect(getBlockOn(blocks, '2027-01-05')?.kind).toBe('booking')
    expect(getBlockOn(blocks, '2027-01-06')).toBeUndefined()
  })
})

it('keeps a search in the address and ignores damaged values', () => {
  const search = { pickup: 'Kochi & more', startsAt: 5, endsAt: 9, passengers: 4, hasAc: true }
  expect(readSearch(new URLSearchParams(toParams({ ...search, maxPrice: undefined, onlyAvailable: false })))).toEqual(search)
  expect(isComplete(readSearch(new URLSearchParams('pickup=Kochi&startsAt=abc&passengers=-3')))).toBe(false)
})
