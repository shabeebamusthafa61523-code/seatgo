import { getPlace } from '@/data/places'
import { formatDuration, formatTime } from '@/lib/date'
import type { PlaceId, Ride } from '@/types/ride'

/** One piece of the dotted line, centred under the stop markers. */
const LINE = 'absolute left-20 border-l-2 border-dotted border-[#a9b8b0]'

interface RouteTimelineProps {
  ride: Pick<Ride, 'from' | 'to' | 'departure' | 'durationMin' | 'distanceKm'>
  /** Towns the taxi passes through on the way. */
  via?: PlaceId[]
  pickup?: string
  dropoff?: string
}

/** Departure above arrival, joined by the route line. */
export function RouteTimeline({ ride, via = [], pickup, dropoff }: RouteTimelineProps) {
  const { from, to, departure, durationMin, distanceKm } = ride
  return (
    <ol>
      <Stop time={formatTime(departure)} name={getPlace(from).name} detail={pickup} />
      <li className="relative py-1.5 pl-[98px] text-xs text-muted">
        <span aria-hidden className={`${LINE} top-0 -bottom-1.5`} />
        {formatDuration(durationMin)}, {distanceKm} km
        {via.length > 0 && (
          <span className="block">Via {via.map((id) => getPlace(id).name).join(', ')}</span>
        )}
      </li>
      <Stop
        time={formatTime(departure + durationMin)}
        name={getPlace(to).name}
        detail={dropoff}
        isEnd
      />
    </ol>
  )
}

interface StopProps {
  time: string
  name: string
  detail?: string
  isEnd?: boolean
}

function Stop({ time, name, detail, isEnd = false }: StopProps) {
  return (
    <li className="relative flex items-start gap-2.5">
      {!isEnd && <span aria-hidden className={`${LINE} top-4 bottom-0`} />}
      <span className="w-16 shrink-0 text-sm leading-6 font-semibold tabular-nums">{time}</span>
      <span
        aria-hidden
        className={`relative mt-[5px] size-3.5 shrink-0 rounded-full border-[3.5px] bg-white ${isEnd ? 'border-accent' : 'border-primary'}`}
      />
      <span className="min-w-0 leading-6">
        <span className="block font-bold">{name}</span>
        {detail && <span className="block text-sm leading-5 text-muted">{detail}</span>}
      </span>
    </li>
  )
}
