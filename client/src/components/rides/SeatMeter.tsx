import { Armchair } from 'lucide-react'
import { pluralize } from '@/lib/format'

/** One seat icon per passenger seat: green seats are free. */
export function SeatMeter({ available, total }: { available: number; total: number }) {
  const isLow = available === 1
  return (
    <div>
      <div className="flex gap-0.5" aria-hidden>
        {Array.from({ length: total }, (_, index) => (
          <Armchair
            key={index}
            className={`size-[18px] ${index < available ? 'fill-mint text-primary' : 'text-[#c3cdc8]'}`}
          />
        ))}
      </div>
      <p className={`mt-1 text-sm font-semibold ${isLow ? 'text-accent-ink' : 'text-primary-dark'}`}>
        {available === 0 ? 'Fully booked' : isLow ? 'Last seat' : `${pluralize(available, 'seat')} left`}
      </p>
    </div>
  )
}
