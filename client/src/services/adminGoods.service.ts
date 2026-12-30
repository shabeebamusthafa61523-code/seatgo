import { api } from '@/services/api'
import type { Page, PageQuery } from '@/types/admin'
import type {
  AdminGoodsBooking,
  AdminGoodsBookingRow,
  AdminGoodsCategory,
  AdminGoodsComplaint,
  AdminGoodsProvider,
  AdminGoodsVehicle,
  AdminGoodsVehicleRow,
  GoodsAuditEntry,
  GoodsBookingsQuery,
  GoodsCategoryFields,
  GoodsProvidersQuery,
  GoodsStats,
  GoodsVehiclesQuery,
} from '@/types/adminGoods'
import type { ComplaintStatus, GoodsProvider } from '@/types/goods'

const get = async <Data>(path: string, params?: object): Promise<Data> =>
  (await api.get<Data>(`/admin/goods/${path}`, { params })).data

export const getStats = () => get<GoodsStats>('stats')
export const getAudit = ({ page }: PageQuery) => get<Page<GoodsAuditEntry>>('audit', { page })

export const getProviders = (query: GoodsProvidersQuery) =>
  get<Page<GoodsProvider>>('providers', query)
export const getProvider = (id: string) => get<AdminGoodsProvider>(`providers/${id}`)

export const getVehicles = (query: GoodsVehiclesQuery) =>
  get<Page<AdminGoodsVehicleRow>>('vehicles', query)

export const getBookings = (query: GoodsBookingsQuery) =>
  get<Page<AdminGoodsBookingRow>>('bookings', query)
export const getBooking = (id: string) => get<AdminGoodsBooking>(`bookings/${id}`)

export const getComplaints = (query: PageQuery) =>
  get<Page<AdminGoodsComplaint>>('complaints', query)

/** Every category, including the ones customers cannot choose. */
export const getCategories = () => get<AdminGoodsCategory[]>('categories')

/** The API wants a reason with every rejection. */
export async function reviewProvider({ id, reason }: { id: string; reason?: string }) {
  const body = reason === undefined ? { status: 'verified' } : { status: 'rejected', reason }
  return (await api.patch<AdminGoodsProvider>(`/admin/goods/providers/${id}/verification`, body)).data
}

export async function setSuspension({ id, reason }: { id: string; reason?: string }) {
  const body = reason === undefined ? { isSuspended: false } : { isSuspended: true, reason }
  return (await api.patch<AdminGoodsProvider>(`/admin/goods/providers/${id}/suspension`, body)).data
}

export async function reviewVehicle({
  id,
  revision,
  reason,
}: {
  id: string
  revision: number
  reason?: string
}) {
  const body =
    reason === undefined ? { status: 'approved', revision } : { status: 'rejected', revision, reason }
  return (await api.patch<AdminGoodsVehicle>(`/admin/goods/vehicles/${id}`, body)).data
}

export type BookingAction = 'cancel' | 'deliver' | 'complete'

export async function changeBooking({
  id,
  action,
  reason,
}: {
  id: string
  action: BookingAction
  reason: string
}) {
  return (await api.post<AdminGoodsBooking>(`/admin/goods/bookings/${id}/${action}`, { reason })).data
}

/** A temporary link. Every request is written to the audit log, so ask only when someone wants to look. */
export async function getBookingFileUrl(id: string, fileId: string): Promise<string> {
  return (await get<{ url: string }>(`bookings/${id}/files/${fileId}`)).url
}

export async function updateComplaint({
  id,
  ...body
}: {
  id: string
  status: Exclude<ComplaintStatus, 'open'>
  resolution?: string
}) {
  return (await api.patch<AdminGoodsComplaint>(`/admin/goods/complaints/${id}`, body)).data
}

export async function createCategory(input: GoodsCategoryFields & { key: string }) {
  return (await api.post<AdminGoodsCategory>('/admin/goods/categories', input)).data
}

export async function updateCategory({
  key,
  changes,
}: {
  key: string
  changes: Partial<GoodsCategoryFields>
}) {
  return (await api.patch<AdminGoodsCategory>(`/admin/goods/categories/${key}`, changes)).data
}
