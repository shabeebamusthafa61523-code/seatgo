import { Badge, type Tone } from '@/components/ui/Badge'
import type { VerificationStatus } from '@/types/driver'

const STATUS: Record<VerificationStatus, { label: string; tone: Tone }> = {
  unverified: { label: 'Not verified', tone: 'amber' },
  pending: { label: 'Being checked', tone: 'amber' },
  verified: { label: 'Verified', tone: 'green' },
  rejected: { label: 'Not approved', tone: 'red' },
}

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const { label, tone } = STATUS[status]
  return <Badge tone={tone}>{label}</Badge>
}
