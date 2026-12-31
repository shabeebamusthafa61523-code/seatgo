/** Shapes that Vehicle Assistance and Vehicle Rental share. Money is in whole rupees. Times are
 * epoch milliseconds. */

export interface GeoPoint {
  lat: number
  lng: number
}

export interface PriceLine {
  label: string
  amount: number
}

/** An estimate or a quote is not agreed. The kind always says which one it is. */
export interface Price {
  kind: 'estimate' | 'quote' | 'agreed' | 'final'
  lines: PriceLine[]
  total: number
}

export interface StatusEvent<Status extends string> {
  status: Status
  at: number
  actor: 'customer' | 'provider' | 'admin' | 'system'
  note?: string
}

export type ReviewStatus = 'unverified' | 'pending' | 'verified' | 'rejected'
export type ItemStatus = 'pending' | 'approved' | 'rejected'

/** A private paper. A temporary link is requested when someone opens it. */
export interface ServiceDocument {
  id: string
  kind: string
  status: ItemStatus
  /** YYYY-MM-DD. */
  expiresOn?: string
  rejectionReason?: string
  submittedAt: number
}

/** A paper that the API asks for. The list comes from the API, never from this app. */
export interface DocumentRequirement {
  kind: string
  label: string
  description?: string
  isRequired: boolean
  needsExpiry: boolean
}

export interface DocumentInput {
  kind: string
  fileId: string
  expiresOn?: string
}

export interface PhotoRef {
  id: string
  /** Missing for private photos. */
  url?: string
}

export interface PublicReview {
  id: string
  author: string
  rating: number
  comment?: string
  createdAt: number
}
export interface ReviewInput {
  rating: number
  comment?: string
}

export type CaseStatus = 'open' | 'in_review' | 'resolved' | 'dismissed'
export interface ServiceComplaint {
  id: string
  category: string
  description: string
  status: CaseStatus
  resolution?: string
  createdAt: number
}
export interface ComplaintInput {
  category: string
  description: string
}
export interface AdminComplaint extends ServiceComplaint {
  /** Code of the request or booking. */
  reference: string
  reporter: { id: string; name: string; role: 'customer' | 'provider' }
  against?: { id: string; name: string }
}
export type ComplaintDecision =
  | { status: 'in_review' }
  | { status: 'resolved' | 'dismissed'; resolution: string }

export interface PageRequest {
  page: number
  status?: string
  search?: string
}

export interface AuditRecord {
  id: string
  adminName: string
  action: string
  subject: string
  reason?: string
  createdAt: number
}

export interface ReportRow {
  label: string
  value: number
  unit: 'count' | 'rupees' | 'minutes' | 'percent'
}
