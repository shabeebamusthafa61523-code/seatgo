import type { ReactNode } from 'react'
import { Phone } from 'lucide-react'
import { DriverPhoto } from '@/components/rides/DriverPhoto'
import { Rating } from '@/components/rides/DriverSummary'

interface PersonCardProps {
  person: { id: string; name: string; photoUrl?: string; rating?: number; phone?: string }
  /** Vehicle, business or experience. */
  details?: ReactNode
}

/** A provider, operator or customer. The number shows only when the API shares it. */
export function PersonCard({ person, details }: PersonCardProps) {
  const { name, rating, phone } = person
  return (
    <div>
      <div className="flex items-center gap-3">
        <DriverPhoto driver={person} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2">
            <span className="font-bold wrap-break-word">{name}</span>
            {rating !== undefined && <Rating value={rating} />}
          </p>
          {details && <div className="text-sm text-muted">{details}</div>}
        </div>
      </div>
      {phone && (
        <a
          href={`tel:${phone.replace(/\s/g, '')}`}
          className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-mint px-5 text-[15px] font-bold text-primary-dark transition hover:bg-mint-dark"
        >
          <Phone className="size-5" aria-hidden />
          Call {phone}
        </a>
      )}
    </div>
  )
}
