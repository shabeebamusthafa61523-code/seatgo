import { BadgeCheck, CarFront } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Rating } from '@/components/rides/DriverSummary'
import { Badge } from '@/components/ui/Badge'
import { formatRupees } from '@/lib/format'
import type { RentalListing } from '@/types/rental'

export function ListingCard({ listing, to }: { listing: RentalListing; to: string }) {
  const { name, category, seats, luggage, hasAc, transmission, hasChauffeur, operator, photos, rating, isAvailable, price, startingPrice } = listing
  const photo = photos.find(({ url }) => url)?.url
  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-card bg-white shadow-card transition hover:shadow-raised">
      {photo ? (
        <img src={photo} alt="" loading="lazy" className="aspect-video w-full bg-mint object-cover" />
      ) : (
        <div className="grid aspect-video place-items-center bg-mint text-primary">
          <CarFront className="size-12" aria-hidden />
        </div>
      )}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-lg font-bold wrap-break-word">
              <Link to={to} className="after:absolute after:inset-0">
                {name}
              </Link>
            </h3>
            <p className="text-sm text-muted">{category.name}</p>
          </div>
          <Badge tone={isAvailable ? 'green' : 'grey'}>{isAvailable ? 'Available' : 'Not available'}</Badge>
        </div>
        <p className="mt-2 text-[15px]">
          {[`${seats} seats`, `${luggage} bags`, hasAc ? 'AC' : 'No AC', transmission].filter(Boolean).join(', ')}
        </p>
        <p className="text-[15px]">{hasChauffeur ? 'With chauffeur' : 'Self-drive'}</p>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-muted">
          {operator.name}
          {operator.isVerified && <BadgeCheck className="size-4 text-primary" aria-label="Verified operator" />}
          <Rating value={operator.rating} />
          {rating !== undefined && <span>Vehicle {rating.toFixed(1)} of 5</span>}
        </p>
        {price ? (
          <p className="mt-auto pt-3">
            <strong className="text-xl font-extrabold">{formatRupees(price.total)}</strong>{' '}
            <span className="text-sm text-muted">
              {price.kind === 'estimate' ? 'estimated for your dates' : 'for your dates'}
            </span>
            <span className="block text-sm text-muted">
              {price.lines.map(({ label, amount }) => `${label} ${formatRupees(amount)}`).join(', ')}
            </span>
          </p>
        ) : startingPrice ? (
          <p className="mt-auto pt-3">
            <span className="text-sm text-muted">From </span>
            <strong className="text-xl font-extrabold">{formatRupees(startingPrice.amount)}</strong>
            <span className="text-sm text-muted"> / {startingPrice.unit}</span>
          </p>
        ) : null}
      </div>
    </article>
  )
}
