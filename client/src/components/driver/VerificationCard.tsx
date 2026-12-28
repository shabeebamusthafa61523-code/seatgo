import { Circle, CircleCheck } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { getProfileSteps } from '@/lib/driverRide'
import type { DriverProfile, DriverVehicle } from '@/types/driver'

interface VerificationCardProps {
  profile: DriverProfile
  vehicles: DriverVehicle[]
}

/** Shows which details are filled in. SeatGo does not check documents yet, so nobody is verified. */
export function VerificationCard({ profile, vehicles }: VerificationCardProps) {
  return (
    <Card title="Verification" action={<Badge tone="amber">Not verified</Badge>}>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        {getProfileSteps(profile, vehicles).map(({ label, done }) => (
          <li key={label} className="flex items-start gap-2 text-sm">
            {done ? (
              <CircleCheck className="size-5 shrink-0 text-primary" aria-hidden />
            ) : (
              <Circle className="size-5 shrink-0 text-[#a9b8b0]" aria-hidden />
            )}
            <span>
              <span className="block font-semibold">{label}</span>
              <span className="text-muted">{done ? 'Added' : 'Needed'}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-muted">
        SeatGo cannot check documents yet. Your details are saved, and verification will open later.
      </p>
    </Card>
  )
}
