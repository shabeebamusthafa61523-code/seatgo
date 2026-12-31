import { Navigation } from 'lucide-react'
import type { AssistancePlace } from '@/types/assistance'

/** A place in words, with directions when there is a pin. */
export function PlaceDetails({ label, place }: { label: string; place: AssistancePlace }) {
  const { landmark, area, pin } = place
  return (
    <div>
      <h3 className="text-sm text-muted">{label}</h3>
      {area && <p className="font-semibold">{area}</p>}
      {landmark && <p className="text-[15px] wrap-break-word">{landmark}</p>}
      {pin && (
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${pin.lat},${pin.lng}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-primary-dark hover:underline"
        >
          <Navigation className="size-4" aria-hidden />
          Directions
        </a>
      )}
    </div>
  )
}
