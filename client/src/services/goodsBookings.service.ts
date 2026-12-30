import { api } from '@/services/api'
import type { Page, PageQuery } from '@/types/admin'
import type {
  ComplaintCategory,
  CustomerQuote,
  GoodsAreaInput,
  GoodsBooking,
  GoodsBookingDraft,
  GoodsComplaint,
  GoodsEstimate,
  PricingMode,
} from '@/types/goods'

const PATH = '/goods/bookings'

/** Prices depend on the area, so the address stays out of this request. */
const toArea = ({ place, locality, district, pin }: GoodsAreaInput) => ({
  place,
  locality,
  district,
  pin,
})

export async function getEstimate(draft: GoodsBookingDraft): Promise<GoodsEstimate> {
  const { pickup, delivery, goods, vehicleCategory, loadingAssistance, unloadingAssistance } = draft
  const { data } = await api.post<GoodsEstimate>('/goods/estimate', {
    pickup: toArea(pickup),
    delivery: toArea(delivery),
    weightKg: goods.weightKg,
    vehicleCategory,
    loadingAssistance,
    unloadingAssistance,
  })
  return data
}

/** The total the customer saw goes along with a set price, so a changed one is refused. */
export async function createBooking(
  input: GoodsBookingDraft & { pricingMode: PricingMode; expectedTotal?: number },
): Promise<GoodsBooking> {
  return (await api.post<GoodsBooking>(PATH, input)).data
}

export async function getBookings(params: PageQuery): Promise<Page<GoodsBooking>> {
  return (await api.get<Page<GoodsBooking>>(PATH, { params })).data
}

export async function getBooking(id: string): Promise<GoodsBooking> {
  return (await api.get<GoodsBooking>(`${PATH}/${id}`)).data
}

export async function cancelBooking({ id, reason }: { id: string; reason?: string }) {
  return (await api.post<GoodsBooking>(`${PATH}/${id}/cancel`, { reason })).data
}

export async function confirmReceipt({ id }: { id: string }) {
  return (await api.post<GoodsBooking>(`${PATH}/${id}/confirm-receipt`)).data
}

/** Only quotes that can be chosen now, cheapest first. */
export async function getQuotes(id: string): Promise<CustomerQuote[]> {
  return (await api.get<CustomerQuote[]>(`${PATH}/${id}/quotes`)).data
}

export async function selectQuote({ id, quoteId }: { id: string; quoteId: string }) {
  return (await api.post<GoodsBooking>(`${PATH}/${id}/quotes/${quoteId}/select`)).data
}

/** A temporary link to a private photo. */
export async function getFileUrl(id: string, fileId: string): Promise<string> {
  return (await api.get<{ url: string }>(`${PATH}/${id}/files/${fileId}`)).data.url
}

export async function getComplaints(id: string): Promise<GoodsComplaint[]> {
  return (await api.get<GoodsComplaint[]>(`${PATH}/${id}/complaints`)).data
}

export async function createComplaint({
  id,
  ...input
}: {
  id: string
  category: ComplaintCategory
  description: string
}) {
  return (await api.post<GoodsComplaint>(`${PATH}/${id}/complaints`, input)).data
}
