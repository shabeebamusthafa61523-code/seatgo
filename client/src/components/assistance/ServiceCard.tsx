import { createElement } from 'react'
import { Badge, type Tone } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { getServiceIcon, VEHICLE_KINDS } from '@/lib/assistance'
import { formatRupees } from '@/lib/format'
import type { AssistanceService } from '@/types/assistance'

const AVAILABILITY: Record<AssistanceService['availability'], { label: string; tone: Tone }> = {
  available: { label: 'Available near you', tone: 'green' },
  limited: { label: 'Few providers', tone: 'amber' },
  unavailable: { label: 'Not available here', tone: 'grey' },
  unknown: { label: 'Set your place to check', tone: 'grey' },
}

export function ServiceCard({ service, state }: { service: AssistanceService; state?: unknown }) {
  const { key, name, description, vehicleKinds, availability, callOutCharge } = service
  const { label, tone } = AVAILABILITY[availability]
  return (
    <article className="flex h-full flex-col rounded-card bg-white p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-12 place-items-center rounded-xl bg-mint text-primary">
          {createElement(getServiceIcon(key), { className: 'size-6', 'aria-hidden': true })}
        </span>
        <Badge tone={tone}>{label}</Badge>
      </div>
      <h3 className="mt-3 text-lg font-bold">{name}</h3>
      <p className="mt-1 text-[15px]">{description}</p>
      <p className="mt-2 mb-4 text-sm text-muted">
        For {vehicleKinds.map((kind) => VEHICLE_KINDS[kind]).join(', ')}
        {callOutCharge !== undefined && `. From ${formatRupees(callOutCharge)}`}
      </p>
      {availability !== 'unavailable' && (
        <ButtonLink
          to={`/assistance/new?service=${encodeURIComponent(key)}`}
          state={state}
          aria-label={`Get help: ${name}`}
          className="mt-auto"
        >
          Get help
        </ButtonLink>
      )}
    </article>
  )
}
