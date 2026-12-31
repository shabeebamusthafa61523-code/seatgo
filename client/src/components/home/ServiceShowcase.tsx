import { ArrowRight, Check, Clock3 } from 'lucide-react'
import { Palm } from '@/components/brand/KeralaScene'
import { Vehicle } from '@/components/brand/Vehicles'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { isAvailable, type ServiceId } from '@/config/services'
import { SERVICES, type Service } from '@/data/services'

/** The four services. One that is not available has no button, only a note. */
export function ServiceShowcase() {
  return (
    <ul className="grid gap-5 lg:grid-cols-2 lg:gap-6">
      {SERVICES.map((service) => (
        <li key={service.id} id={service.anchor} className="scroll-mt-24">
          <ServiceTile service={service} />
        </li>
      ))}
    </ul>
  )
}

function ServiceTile({ service }: { service: Service }) {
  const { id, name, description, features, cta, ctaPath, soonNote, anchor } = service
  const isOpen = isAvailable(id)
  const titleId = `${anchor}-title`

  return (
    <article
      aria-labelledby={titleId}
      data-service={id}
      className="flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-card transition-shadow duration-200 hover:shadow-raised"
    >
      <ServiceScene service={id} />
      <div className="flex flex-1 flex-col p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id={titleId} className="text-2xl font-extrabold tracking-tight">
            {name}
          </h3>
          {!isOpen && <Badge tone="amber">Coming soon</Badge>}
        </div>
        <p className="mt-2 max-w-md text-muted">{description}</p>
        <ul
          aria-label={isOpen ? `${name} includes` : `Planned for ${name}`}
          className="mt-5 mb-6 grid gap-x-5 gap-y-2.5 text-sm font-semibold min-[420px]:grid-cols-2"
        >
          {features.map((feature) => (
            <li key={feature} className="flex items-start gap-2">
              {isOpen ? (
                <Check className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={3} aria-hidden />
              ) : (
                <Clock3 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              )}
              {feature}
            </li>
          ))}
        </ul>
        {isOpen ? (
          <ButtonLink to={ctaPath} className="mt-auto w-full sm:w-fit">
            {cta}
            <ArrowRight className="size-5" aria-hidden />
          </ButtonLink>
        ) : (
          <p className="mt-auto rounded-xl bg-mint px-4 py-3.5 text-sm font-semibold text-primary-dark">
            {soonNote}
          </p>
        )}
      </div>
    </article>
  )
}

function ServiceScene({ service }: { service: ServiceId }) {
  return (
    <svg
      viewBox="0 0 560 190"
      preserveAspectRatio="xMidYMax slice"
      className="h-40 w-full shrink-0 bg-mint sm:h-48"
      aria-hidden
    >
      <path d="M-200 128C-60 70 60 74 170 112S360 60 470 96S640 84 780 120V190H-200Z" className="fill-mint-dark" />
      <g opacity="0.16">
        <Palm x={96} y={158} scale={1.05} lean={12} />
        <Palm x={462} y={158} scale={1.2} lean={-14} />
      </g>
      <path d="M-200 156H780V190H-200Z" className="fill-primary-deep" />
      <path d="M-200 175H780" stroke="#fff" strokeOpacity="0.55" strokeWidth="2.5" strokeDasharray="22 18" />
      <g transform="translate(164 48) scale(1.17)">
        <Vehicle service={service} />
      </g>
    </svg>
  )
}
