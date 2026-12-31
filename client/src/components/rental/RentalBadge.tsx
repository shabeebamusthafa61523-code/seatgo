import { Badge } from '@/components/ui/Badge'
import { RENTAL_LABELS, RENTAL_TONES, VEHICLE_LOOKS } from '@/lib/rental'
import type { RentalStatus, RentalVehicleStatus } from '@/types/rental'

export const RentalBadge = ({ status }: { status: RentalStatus }) => (
  <Badge tone={RENTAL_TONES[status]}>{RENTAL_LABELS[status]}</Badge>
)
export const VehicleBadge = ({ status }: { status: RentalVehicleStatus }) => (
  <Badge tone={VEHICLE_LOOKS[status].tone}>{VEHICLE_LOOKS[status].label}</Badge>
)
