import { ArrowRight } from 'lucide-react'
import { Vehicle } from '@/components/brand/Vehicles'
import { ButtonLink } from '@/components/ui/Button'
import type { ServiceId } from '@/config/services'
import { SERVICES, type Service } from '@/data/services'
import { useServiceAvailability, type Availability } from '@/hooks/useServiceAvailability'

const STATUS: Record<Exclude<Availability, 'unknown'>, { label: string; dot: string }> = {
  open: { label: 'Available', dot: 'bg-primary' },
  soon: { label: 'Coming soon', dot: 'bg-muted/50' },
  paused: { label: 'Temporarily unavailable', dot: 'bg-accent' },
  checking: { label: 'Checking availability…', dot: 'bg-line' },
}

/** The four services. Only one that can be used has a button. */
export function ServiceShowcase() {
  const getAvailability = useServiceAvailability()

  return (
    <ul className="grid gap-5 md:grid-cols-2 lg:gap-6">
      {SERVICES.map((service) => (
        <li key={service.id} id={service.anchor} className="scroll-mt-24">
          <ServiceTile service={service} availability={getAvailability(service.id)} />
        </li>
      ))}
    </ul>
  )
}

function ServiceTile({ service, availability }: { service: Service; availability: Availability }) {
  const { id, name, description, cta, ctaPath, soonNote, anchor } = service
  const titleId = `${anchor}-title`

  return (
    <article
      aria-labelledby={titleId}
      className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white"
    >
      <ServiceScene service={id} />
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <h3 id={titleId} className="text-xl font-bold tracking-tight">
          {name}
        </h3>
        <p className="mt-1.5 max-w-md text-muted">{description}</p>
        {availability === 'soon' && soonNote && <p className="mt-1.5 text-sm text-muted">{soonNote}</p>}
        <div className="mt-auto flex min-h-12 flex-wrap items-center justify-between gap-3 pt-5">
          {availability !== 'unknown' && (
            <p className="flex items-center gap-2 text-sm font-semibold">
              <span className={`size-2 rounded-full ${STATUS[availability].dot}`} aria-hidden />
              {STATUS[availability].label}
            </p>
          )}
          {(availability === 'open' || availability === 'unknown') && (
            <ButtonLink to={ctaPath} className="ml-auto">
              {cta}
              <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
          )}
        </div>
      </div>
    </article>
  )
}

/** The vehicle of a service, on the colour of that service. */
function ServiceScene({ service }: { service: ServiceId }) {
  return (
    <svg
      data-service={service}
      viewBox="0 0 560 168"
      preserveAspectRatio="xMidYMax slice"
      className="h-40 w-full shrink-0 bg-mint sm:h-44"
      aria-hidden
    >
      <path d="M-400 142H960V168H-400Z" className="fill-mint-dark" />
      <g transform="translate(170 40) scale(1.1)">
        <Vehicle service={service} />
      </g>
    </svg>
  )
}
