import { DOCUMENTS, PROVIDER, VEHICLE } from '@/test/goodsData'
import type {
  AdminGoodsBooking,
  AdminGoodsCategory,
  AdminGoodsComplaint,
  AdminGoodsProvider,
} from '@/types/adminGoods'

/** Answers of the admin API, for tests only. */
export const ADMIN_PROVIDER: AdminGoodsProvider = {
  ...PROVIDER,
  verificationStatus: 'pending',
  vehicles: [{ ...VEHICLE, revision: 4 }],
  documents: DOCUMENTS,
}

export const ADMIN_CATEGORIES: AdminGoodsCategory[] = [
  {
    key: 'mini-truck',
    name: 'Mini Truck',
    description: '',
    maxLoadKg: 1000,
    isActive: true,
    sortOrder: 10,
    pricing: { baseFare: 500, includedKm: 5, perKm: 22.5, minimumFare: 600 },
    loadingCharge: 200,
  },
  { key: 'large-truck', name: 'Large Truck', description: '', isActive: true, sortOrder: 20 },
]

export const ADMIN_BOOKING: AdminGoodsBooking = {
  id: 'GTABC234',
  status: 'in_transit',
  timing: 'scheduled',
  pickupAt: Date.parse('2026-06-01T04:30:00Z'),
  openUntil: Date.parse('2026-06-01T04:30:00Z'),
  isExpired: false,
  goods: {
    type: 'furniture',
    description: 'Two wooden beds',
    weightKg: 300,
    itemCount: 2,
    photoIds: ['f1'],
  },
  vehicleCategory: { key: 'mini-truck', name: 'Mini Truck' },
  loadingAssistance: true,
  unloadingAssistance: false,
  pricingMode: 'fixed',
  price: {
    kind: 'confirmed',
    source: 'fixed',
    confirmedAt: 1,
    vehicleFare: 1500,
    loadingCharge: 200,
    unloadingCharge: 0,
    total: 1700,
  },
  createdAt: 1,
  updatedAt: 1,
  vehicle: { model: 'Tata Ace Gold', registration: 'KL 10 G 1000', maxLoadKg: 750 },
  history: [{ status: 'requested', at: 1, actor: 'customer' }],
  proof: { photoIds: [], note: '' },
  instructions: 'Ring the bell',
  pickup: { place: 'manjeri', locality: 'Manjeri', district: 'malappuram', address: '12 Market Road' },
  delivery: { locality: 'Nilambur', district: 'malappuram', address: '4 River View' },
  contact: { name: 'Test Customer', phone: '+91 90000 00002' },
  driver: { id: 'p1', name: 'Test Driver', phone: '+91 90000 00001' },
  previousDrivers: [],
  customerId: 'c1',
  quotes: [],
  complaints: [],
}

export const ADMIN_COMPLAINT: AdminGoodsComplaint = {
  id: 'k1',
  category: 'goods_damage',
  description: 'One bed arrived with a broken leg',
  status: 'open',
  createdAt: 1,
  bookingId: 'GTABC234',
  reporter: { id: 'c1', name: 'Test Customer' },
  against: { id: 'p1', name: 'Test Driver' },
}
