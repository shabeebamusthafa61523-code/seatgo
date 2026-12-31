import { useQuery } from '@tanstack/react-query'
import { useAdminMutation, useItem, useList } from '@/hooks/useAdmin'
import * as adminGoods from '@/services/adminGoods.service'
import type { PageQuery } from '@/types/admin'
import type {
  GoodsBookingsQuery,
  GoodsProvidersQuery,
  GoodsVehiclesQuery,
} from '@/types/adminGoods'

// All under "admin", so that reviewing a document reloads these too.
export const useGoodsStats = () =>
  useQuery({ queryKey: ['admin', 'goods-stats'], queryFn: adminGoods.getStats })
export const useAdminGoodsCategories = () =>
  useQuery({ queryKey: ['admin', 'goods-categories'], queryFn: adminGoods.getCategories })

export const useAdminGoodsProviders = (query: GoodsProvidersQuery) =>
  useList('goods-providers', adminGoods.getProviders, query)
export const useAdminGoodsVehicles = (query: GoodsVehiclesQuery) =>
  useList('goods-vehicles', adminGoods.getVehicles, query)
export const useAdminGoodsBookings = (query: GoodsBookingsQuery) =>
  useList('goods-bookings', adminGoods.getBookings, query)
export const useAdminGoodsComplaints = (query: PageQuery) =>
  useList('goods-complaints', adminGoods.getComplaints, query)
export const useGoodsAudit = (query: PageQuery) =>
  useList('goods-audit', adminGoods.getAudit, query)

export const useAdminGoodsProvider = (id: string) =>
  useItem('goods-providers', adminGoods.getProvider, id)
export const useAdminGoodsBooking = (id: string) =>
  useItem('goods-bookings', adminGoods.getBooking, id)

export const useReviewGoodsProvider = () => useAdminMutation(adminGoods.reviewProvider)
export const useSetGoodsSuspension = () => useAdminMutation(adminGoods.setSuspension)
export const useReviewGoodsVehicle = () => useAdminMutation(adminGoods.reviewVehicle)
export const useChangeGoodsBooking = () => useAdminMutation(adminGoods.changeBooking)
export const useUpdateGoodsComplaint = () => useAdminMutation(adminGoods.updateComplaint)
export const useCreateGoodsCategory = () => useAdminMutation(adminGoods.createCategory)
export const useUpdateGoodsCategory = () => useAdminMutation(adminGoods.updateCategory)
