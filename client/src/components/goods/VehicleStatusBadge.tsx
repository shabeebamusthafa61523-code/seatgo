import { Badge } from '@/components/ui/Badge'
import { isInsuranceOver } from '@/lib/goods'
import type { GoodsVehicle } from '@/types/goods'

export function VehicleStatusBadge({ vehicle }: { vehicle: GoodsVehicle }) {
  if (isInsuranceOver(vehicle)) return <Badge tone="red">Insurance ended</Badge>
  if (vehicle.status === 'approved') return <Badge tone="green">Approved</Badge>
  if (vehicle.status === 'rejected') return <Badge tone="red">Not approved</Badge>
  return <Badge tone="amber">Not approved yet</Badge>
}
