import { ApiError } from '@/lib/apiError'
import { api } from '@/services/api'
import type {
  GoodsDocument,
  GoodsDocumentInput,
  GoodsJob,
  GoodsPage,
  GoodsProvider,
  GoodsQuote,
  GoodsQuoteInput,
  GoodsRequest,
  GoodsStatus,
  GoodsVehicle,
  GoodsVehicleCategory,
  GoodsVehicleInput,
  OperatingAreas,
  PricingMode,
} from '@/types/goods'

/** Null for a driver who has not registered for goods transport. */
export async function getProvider(): Promise<GoodsProvider | null> {
  try {
    return (await api.get<GoodsProvider>('/driver/goods/profile')).data
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}

export async function registerProvider(areas: OperatingAreas): Promise<GoodsProvider> {
  return (await api.post<GoodsProvider>('/driver/goods/profile', areas)).data
}

export async function updateAreas(areas: OperatingAreas): Promise<GoodsProvider> {
  return (await api.patch<GoodsProvider>('/driver/goods/profile', areas)).data
}

export async function setAvailability(isAvailable: boolean): Promise<GoodsProvider> {
  return (await api.put<GoodsProvider>('/driver/goods/availability', { isAvailable })).data
}

export async function requestVerification(): Promise<GoodsProvider> {
  return (await api.post<GoodsProvider>('/driver/goods/verification')).data
}

export async function getCategories(): Promise<GoodsVehicleCategory[]> {
  return (await api.get<GoodsVehicleCategory[]>('/goods/categories')).data
}

export async function getVehicles(): Promise<GoodsVehicle[]> {
  return (await api.get<GoodsVehicle[]>('/driver/goods/vehicles')).data
}

/** Adds a vehicle, or changes the one with the given ID. */
export async function saveVehicle({ id, ...input }: GoodsVehicleInput): Promise<GoodsVehicle> {
  const { data } = id
    ? await api.put<GoodsVehicle>(`/driver/goods/vehicles/${id}`, input)
    : await api.post<GoodsVehicle>('/driver/goods/vehicles', input)
  return data
}

export async function deleteVehicle(id: string): Promise<void> {
  await api.delete(`/driver/goods/vehicles/${id}`)
}

export async function getDocuments(): Promise<GoodsDocument[]> {
  return (await api.get<GoodsDocument[]>('/driver/goods/documents')).data
}

export async function submitDocument(input: GoodsDocumentInput): Promise<GoodsDocument> {
  return (await api.post<GoodsDocument>('/driver/goods/documents', input)).data
}

/* Requests & Quotes */

export async function getRequests(params: {
  mode?: PricingMode
  page?: number
  limit?: number
} = {}): Promise<GoodsPage<GoodsRequest>> {
  return (await api.get<GoodsPage<GoodsRequest>>('/driver/goods/requests', { params })).data
}

export async function getRequest(code: string): Promise<GoodsRequest> {
  return (await api.get<GoodsRequest>(`/driver/goods/requests/${code}`)).data
}

export async function acceptRequest({
  code,
  vehicleId,
}: {
  code: string
  vehicleId: string
}): Promise<GoodsJob> {
  return (await api.post<GoodsJob>(`/driver/goods/requests/${code}/accept`, { vehicleId })).data
}

export async function declineRequest(code: string): Promise<void> {
  await api.post(`/driver/goods/requests/${code}/decline`)
}

export async function submitQuote({ code, ...input }: GoodsQuoteInput): Promise<GoodsQuote> {
  return (await api.post<GoodsQuote>(`/driver/goods/requests/${code}/quote`, input)).data
}

export async function withdrawQuote(code: string): Promise<void> {
  await api.delete(`/driver/goods/requests/${code}/quote`)
}

/* Active & Past Jobs */

export async function getJobs(params: {
  status?: GoodsStatus
  page?: number
  limit?: number
} = {}): Promise<GoodsPage<GoodsJob>> {
  return (await api.get<GoodsPage<GoodsJob>>('/driver/goods/jobs', { params })).data
}

export async function getJob(code: string): Promise<GoodsJob> {
  return (await api.get<GoodsJob>(`/driver/goods/jobs/${code}`)).data
}

export async function setJobStatus({
  code,
  status,
  deliveryCode,
}: {
  code: string
  status: GoodsStatus
  deliveryCode?: string
}): Promise<GoodsJob> {
  return (
    await api.post<GoodsJob>(`/driver/goods/jobs/${code}/status`, {
      status,
      ...(deliveryCode ? { deliveryCode } : {}),
    })
  ).data
}

export async function addProof({
  code,
  photoIds,
  note,
}: {
  code: string
  photoIds: string[]
  note?: string
}): Promise<GoodsJob> {
  return (
    await api.post<GoodsJob>(`/driver/goods/jobs/${code}/proof`, {
      photoIds,
      ...(note !== undefined ? { note } : {}),
    })
  ).data
}

export async function cancelJob({ code, reason }: { code: string; reason: string }): Promise<void> {
  await api.post(`/driver/goods/jobs/${code}/cancel`, { reason })
}

export async function getDriverFileUrl(
  code: string,
  fileId: string,
): Promise<{ url: string; expiresAt?: number }> {
  return (await api.get<{ url: string; expiresAt?: number }>(`/driver/goods/files/${code}/${fileId}`)).data
}
