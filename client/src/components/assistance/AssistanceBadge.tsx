import { Badge } from '@/components/ui/Badge'
import { ASSISTANCE_LABELS, ASSISTANCE_TONES } from '@/lib/assistance'
import type { AssistanceStatus } from '@/types/assistance'

export const AssistanceBadge = ({ status }: { status: AssistanceStatus }) => (
  <Badge tone={ASSISTANCE_TONES[status]}>{ASSISTANCE_LABELS[status]}</Badge>
)
