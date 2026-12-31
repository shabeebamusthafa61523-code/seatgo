import { Badge, type Tone } from '@/components/ui/Badge'
import { GOODS_STATUS_LABELS } from '@/lib/goods'
import type { GoodsStatus } from '@/types/goods'

const TONES: Record<GoodsStatus, Tone> = {
  requested: 'amber',
  quotation_pending: 'amber',
  quotation_received: 'amber',
  confirmed: 'green',
  driver_assigned: 'green',
  driver_arrived: 'green',
  goods_picked_up: 'green',
  in_transit: 'green',
  delivered: 'green',
  completed: 'grey',
  cancelled: 'red',
}

export const GoodsStatusBadge = ({ status }: { status: GoodsStatus }) => (
  <Badge tone={TONES[status]}>{GOODS_STATUS_LABELS[status]}</Badge>
)
