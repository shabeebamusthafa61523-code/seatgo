import { Badge, type Tone } from '@/components/ui/Badge'
import type { CaseStatus, ItemStatus, ReviewStatus } from '@/types/service'

type Looks<Status extends string> = Record<Status, { label: string; tone: Tone }>

const ITEM: Looks<ItemStatus> = {
  pending: { label: 'Being checked', tone: 'amber' },
  approved: { label: 'Approved', tone: 'green' },
  rejected: { label: 'Not approved', tone: 'red' },
}
const REVIEW: Looks<ReviewStatus> = {
  unverified: { label: 'Not verified', tone: 'grey' },
  pending: { label: 'Being checked', tone: 'amber' },
  verified: { label: 'Verified', tone: 'green' },
  rejected: { label: 'Not approved', tone: 'red' },
}
const CASE: Looks<CaseStatus> = {
  open: { label: 'New', tone: 'amber' },
  in_review: { label: 'Being looked at', tone: 'amber' },
  resolved: { label: 'Resolved', tone: 'green' },
  dismissed: { label: 'Dismissed', tone: 'grey' },
}

export const ItemBadge = ({ status }: { status: ItemStatus }) => (
  <Badge tone={ITEM[status].tone}>{ITEM[status].label}</Badge>
)
export const ReviewBadge = ({ status }: { status: ReviewStatus }) => (
  <Badge tone={REVIEW[status].tone}>{REVIEW[status].label}</Badge>
)
export const CaseBadge = ({ status }: { status: CaseStatus }) => (
  <Badge tone={CASE[status].tone}>{CASE[status].label}</Badge>
)
