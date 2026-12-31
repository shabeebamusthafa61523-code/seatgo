import { api } from '@/services/api'
import type {
  AdminBooking,
  AdminDriver,
  AdminRide,
  AdminRideDetails,
  AdminStats,
  AdminUser,
  AdminUserRow,
  AuditEntry,
  DriverDocument,
  Page,
  PageQuery,
  PlatformSettings,
  PlatformSettingsPatch,
  UserStatus,
} from '@/types/admin'
import type { DriverProfile } from '@/types/driver'

const get = async <Data>(path: string, params?: object): Promise<Data> =>
  (await api.get<Data>(`/admin/${path}`, { params })).data

export const getStats = () => get<AdminStats>('stats')
export const getAudit = (query: PageQuery) => get<Page<AuditEntry>>('audit', { page: query.page })

export const getDrivers = ({ page, status }: PageQuery) =>
  get<Page<DriverProfile>>('drivers', { page, status })
export const getDriver = (id: string) => get<AdminDriver>(`drivers/${id}`)

export const getUsers = (query: PageQuery & { role?: string }) =>
  get<Page<AdminUserRow>>('users', query)
export const getUser = (id: string) => get<AdminUser>(`users/${id}`)

export const getRides = (query: PageQuery & { date?: string }) => get<Page<AdminRide>>('rides', query)
export const getRide = (id: string) => get<AdminRideDetails>(`rides/${id}`)

export const getBookings = (query: PageQuery) => get<Page<AdminBooking>>('bookings', query)
export const getBooking = (id: string) => get<AdminBooking>(`bookings/${id}`)

/** The API wants a reason with every rejection. */
export async function reviewDriver({ id, reason }: { id: string; reason?: string }) {
  const body = reason === undefined ? { status: 'verified' } : { status: 'rejected', reason }
  return (await api.patch<DriverProfile>(`/admin/drivers/${id}/verification`, body)).data
}

export async function reviewDocument({ id, reason }: { id: string; reason?: string }) {
  const body = reason === undefined ? { status: 'approved' } : { status: 'rejected', reason }
  return (await api.patch<DriverDocument>(`/admin/documents/${id}`, body)).data
}

/** Generates a temporary signed Cloudinary URL and writes an audit log entry. */
export async function getDocumentDownloadUrl(
  id: string,
): Promise<{ url: string; expiresAt?: number }> {
  return (await api.get<{ url: string; expiresAt?: number }>(`/admin/documents/${id}/download`)).data
}

export async function setUserStatus({
  id,
  ...body
}: {
  id: string
  status: UserStatus
  reason?: string
}) {
  return (await api.patch<AdminUser>(`/admin/users/${id}/status`, body)).data
}

export async function cancelRide({ id, reason }: { id: string; reason: string }) {
  return (await api.post<AdminRideDetails>(`/admin/rides/${id}/cancel`, { reason })).data
}

export const getSettings = () => get<PlatformSettings>('settings')

export async function updateSettings(patch: PlatformSettingsPatch) {
  return (await api.patch<PlatformSettings>('/admin/settings', patch)).data
}
