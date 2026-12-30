import type { AuditEntry, PageQuery } from '@/types/admin'
import type {
  GoodsArea,
  GoodsBooking,
  GoodsComplaint,
  GoodsDocument,
  GoodsPrice,
  GoodsProvider,
  GoodsQuote,
  GoodsStatus,
  GoodsType,
  GoodsVehicle,
  GoodsVehicleCategory,
  PricingMode,
} from '@/types/goods'

interface Person {
  id: string
  name: string
}

export interface GoodsStats {
  bookings: Record<'total' | 'open' | 'current' | 'completed' | 'cancelled', number>
  providers: Record<'pending' | 'verified' | 'suspended', number>
  vehiclesToReview: number
  openComplaints: number
}

/** Rupees. The vehicle's fare only: help with loading has its own price. */
export interface GoodsPricing {
  baseFare: number
  includedKm: number
  perKm: number
  minimumFare: number
}

/** Without prices, customers have to ask for quotes. */
export interface AdminGoodsCategory extends GoodsVehicleCategory {
  isActive: boolean
  sortOrder: number
  pricing?: GoodsPricing
  loadingCharge?: number
  unloadingCharge?: number
}

/** Null clears a value. */
export interface GoodsCategoryFields {
  name: string
  description: string
  isActive: boolean
  sortOrder: number
  maxLoadKg: number | null
  pricing: GoodsPricing | null
  loadingCharge: number | null
  unloadingCharge: number | null
}

export interface AdminGoodsVehicle extends GoodsVehicle {
  /** Sent back with a decision, so that nobody approves details they have not seen. */
  revision: number
}

export interface AdminGoodsVehicleRow extends AdminGoodsVehicle {
  driver: Person
}

export interface AdminGoodsProvider extends GoodsProvider {
  vehicles: AdminGoodsVehicle[]
  /** Newest first, with the driving licence. */
  documents: GoodsDocument[]
}

export interface AdminGoodsBookingRow {
  id: string
  status: GoodsStatus
  pricingMode: PricingMode
  price: GoodsPrice
  pickup: GoodsArea
  delivery: GoodsArea
  goodsType: GoodsType
  vehicleCategory: { key: string; name: string }
  customer: Person
  driver?: Person
  pickupAt: number
  createdAt: number
}

export interface AdminGoodsBooking extends GoodsBooking {
  customerId: string
  quotes: (GoodsQuote & { driver: Person })[]
  complaints: GoodsComplaint[]
}

export interface AdminGoodsComplaint extends GoodsComplaint {
  bookingId?: string
  reporter: Person
  against?: Person
}

export type GoodsAuditAction =
  | 'goods_provider.verified'
  | 'goods_provider.rejected'
  | 'goods_provider.suspended'
  | 'goods_provider.reactivated'
  | 'goods_vehicle.approved'
  | 'goods_vehicle.rejected'
  | 'goods_category.created'
  | 'goods_category.updated'
  | 'goods_booking.cancelled'
  | 'goods_booking.delivered'
  | 'goods_booking.completed'
  | 'goods_file.accessed'
  | 'goods_complaint.updated'

export interface GoodsAuditEntry extends Omit<AuditEntry, 'action'> {
  action: GoodsAuditAction
}

export type GoodsBookingsQuery = PageQuery & { mode?: string }
export type GoodsProvidersQuery = PageQuery & { suspended?: 'true' | 'false' }
export type GoodsVehiclesQuery = PageQuery & { category?: string }
