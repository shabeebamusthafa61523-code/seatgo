import type { GoodsDocument, GoodsProvider, GoodsVehicle } from '@/types/goods'

/** Answers of the API, for tests only. */
export const PROVIDER: GoodsProvider = {
  id: 'p1',
  name: 'Test Driver',
  phone: '+91 90000 00001',
  licence: { number: 'KL10 20150000001', vehicleClass: 'LMV', expiresOn: '2090-01-01' },
  operatingDistricts: ['malappuram'],
  operatingPlaces: [],
  isAvailable: false,
  verificationStatus: 'unverified',
  isSuspended: false,
  jobsCompleted: 0,
}

export const VEHICLE: GoodsVehicle = {
  id: 'v1',
  category: 'mini-truck',
  model: 'Tata Ace Gold',
  registration: 'KL 10 G 1000',
  maxLoadKg: 750,
  photos: [],
  status: 'pending',
}

const document = (changes: Partial<GoodsDocument>): GoodsDocument => ({
  id: 'd',
  kind: 'driving_licence',
  fileUrl: '',
  status: 'pending',
  submittedAt: 0,
  ...changes,
})

export const DOCUMENTS: GoodsDocument[] = [
  document({ id: 'd1', documentNumber: 'KL10 20150000001' }),
  document({
    id: 'd2',
    kind: 'vehicle_registration',
    goodsVehicleId: 'v1',
    documentNumber: 'KL 10 G 1000',
  }),
  document({ id: 'd3', kind: 'insurance', goodsVehicleId: 'v1', expiresOn: '2090-01-01' }),
]

export const CATEGORIES = [
  { key: 'mini-truck', name: 'Tata Ace / Mini Truck', description: '', maxLoadKg: 1000 },
  { key: 'pickup-truck', name: 'Pickup Truck', description: '' },
]
