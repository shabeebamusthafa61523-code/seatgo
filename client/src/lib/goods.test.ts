import { describe, expect, it } from 'vitest'
import { describeAreas, findVehicleDocument, getGoodsSteps, isInsuranceOver } from '@/lib/goods'
import { DOCUMENTS, PROVIDER, VEHICLE } from '@/test/goodsData'

const missing = (...args: Parameters<typeof getGoodsSteps>) =>
  getGoodsSteps(...args)
    .filter(({ done }) => !done)
    .map(({ label }) => label)

describe('goods verification steps', () => {
  it('are all done when everything was sent', () => {
    expect(missing(PROVIDER, [VEHICLE], DOCUMENTS)).toEqual([])
  })

  it('list what a new provider still needs', () => {
    const provider = { ...PROVIDER, licence: null, operatingDistricts: [] }
    expect(missing(provider, [], [])).toHaveLength(5)
  })

  it('do not count refused papers or an expired licence', () => {
    const refused = DOCUMENTS.map((document) => ({ ...document, status: 'rejected' as const }))
    expect(missing(PROVIDER, [VEHICLE], refused)).toEqual([
      'Licence document',
      'Vehicle RC and insurance',
    ])
    const licence = { ...PROVIDER.licence!, expiresOn: '2020-01-01' }
    expect(missing({ ...PROVIDER, licence }, [VEHICLE], DOCUMENTS)).toEqual(['Licence details'])
  })

  it('need new papers after the number plate or licence number changed', () => {
    const vehicle = { ...VEHICLE, registration: 'KL 10 Z 1' }
    expect(findVehicleDocument(DOCUMENTS, vehicle, 'vehicle_registration')).toBeUndefined()
    const licence = { ...PROVIDER.licence!, number: 'KL10 20200000001' }
    expect(missing({ ...PROVIDER, licence }, [vehicle], DOCUMENTS)).toEqual([
      'Licence document',
      'Vehicle RC and insurance',
    ])
  })
})

it('describes operating areas', () => {
  expect(describeAreas({ operatingDistricts: ['malappuram'], operatingPlaces: ['kochi'] })).toBe(
    'Malappuram district, Kochi',
  )
})

it('notices when the insurance of an approved vehicle is over', () => {
  expect(isInsuranceOver({ ...VEHICLE, status: 'approved', insuredUntil: '2020-01-01' })).toBe(true)
  expect(isInsuranceOver({ ...VEHICLE, status: 'approved', insuredUntil: '2090-01-01' })).toBe(false)
  expect(isInsuranceOver(VEHICLE)).toBe(false)
})
