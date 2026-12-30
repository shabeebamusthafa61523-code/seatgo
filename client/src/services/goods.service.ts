import { ApiError } from '@/lib/apiError'
import { api } from '@/services/api'
import type {
  GoodsDocument,
  GoodsDocumentInput,
  GoodsProvider,
  GoodsVehicle,
  GoodsVehicleCategory,
  GoodsVehicleInput,
  OperatingAreas,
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
