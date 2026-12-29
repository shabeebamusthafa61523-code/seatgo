import { api } from '@/services/api'
import type {
  BookingRequest,
  DriverDocumentRecord,
  DriverProfile,
  DriverProfileInput,
  DriverRide,
  DriverVehicle,
  PostRideInput,
  Review,
  SubmitDocumentInput,
  VehicleInput,
} from '@/types/driver'

export async function getProfile(): Promise<DriverProfile> {
  return (await api.get<DriverProfile>('/driver/profile')).data
}

export async function updateProfile(changes: DriverProfileInput): Promise<DriverProfile> {
  return (await api.patch<DriverProfile>('/driver/profile', changes)).data
}

export async function getReviews(): Promise<Review[]> {
  return (await api.get<Review[]>('/driver/reviews')).data
}

export async function getVehicles(): Promise<DriverVehicle[]> {
  return (await api.get<DriverVehicle[]>('/driver/vehicles')).data
}

/** Adds a vehicle, or changes the one with the given ID. */
export async function saveVehicle({ id, ...input }: VehicleInput): Promise<DriverVehicle> {
  const { data } = id
    ? await api.put<DriverVehicle>(`/driver/vehicles/${id}`, input)
    : await api.post<DriverVehicle>('/driver/vehicles', input)
  return data
}

export async function deleteVehicle(id: string): Promise<void> {
  await api.delete(`/driver/vehicles/${id}`)
}

export async function getRides(): Promise<DriverRide[]> {
  return (await api.get<DriverRide[]>('/driver/rides')).data
}

export async function postRide(input: PostRideInput): Promise<DriverRide> {
  return (await api.post<DriverRide>('/driver/rides', input)).data
}

export async function updateRide({ id, ...input }: PostRideInput & { id: string }) {
  return (await api.put<DriverRide>(`/driver/rides/${id}`, input)).data
}

export type RideAction = 'start' | 'complete' | 'cancel'

export async function changeRide({ id, action }: { id: string; action: RideAction }) {
  return (await api.post<DriverRide>(`/driver/rides/${id}/${action}`)).data
}

export async function getRequests(): Promise<BookingRequest[]> {
  return (await api.get<BookingRequest[]>('/driver/requests')).data
}

export async function answerRequest({ id, accept }: { id: string; accept: boolean }) {
  const answer = accept ? 'accept' : 'reject'
  return (await api.post<BookingRequest>(`/driver/requests/${id}/${answer}`)).data
}

/** Gives up a booking that was already accepted. */
export async function cancelAccepted(id: string): Promise<BookingRequest> {
  return (await api.post<BookingRequest>(`/driver/requests/${id}/cancel`)).data
}

export async function getDocuments(): Promise<DriverDocumentRecord[]> {
  return (await api.get<DriverDocumentRecord[]>('/driver/documents')).data
}

export async function submitDocument(input: SubmitDocumentInput): Promise<DriverDocumentRecord> {
  return (await api.post<DriverDocumentRecord>('/driver/documents', input)).data
}

export async function getDocumentDownloadUrl(id: string): Promise<{ url: string; expiresAt?: number }> {
  return (await api.get<{ url: string; expiresAt?: number }>(`/driver/documents/${id}/download`)).data
}

export async function requestVerification(): Promise<DriverProfile> {
  return (await api.post<DriverProfile>('/driver/verification')).data
}
