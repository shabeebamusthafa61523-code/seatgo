import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { formatDateTime } from '@/lib/goods'
import { BLOCK_KINDS } from '@/lib/rental'
import { getBlockOn, getMonthDays, shiftMonth } from '@/lib/rentalCalendar'
import type { CalendarBlock } from '@/types/rental'

const LOOKS: Record<CalendarBlock['kind'], string> = {
  booking: 'bg-primary text-white',
  hold: 'bg-accent-soft text-accent-ink',
  maintenance: 'bg-danger-soft text-danger',
  manual: 'bg-[#dfe6e2] text-ink',
}
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

interface AvailabilityCalendarProps {
  /** YYYY-MM. */
  month: string
  blocks: CalendarBlock[]
  onMonth: (month: string) => void
}

/** One month of one vehicle. Free days are white. A tap shows what is on a day. */
export function AvailabilityCalendar({ month, blocks, onMonth }: AvailabilityCalendarProps) {
  const [chosen, setChosen] = useState<string>()
  const { days, offset } = getMonthDays(month)
  const title = new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  const onDay = chosen ? blocks.filter((block) => getBlockOn([block], chosen)) : []

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <Button variant="secondary" aria-label="Earlier month" onClick={() => onMonth(shiftMonth(month, -1))}>
          <ChevronLeft className="size-5" aria-hidden />
        </Button>
        <h3 className="font-bold" aria-live="polite">
          {title}
        </h3>
        <Button variant="secondary" aria-label="Later month" onClick={() => onMonth(shiftMonth(month, 1))}>
          <ChevronRight className="size-5" aria-hidden />
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((day) => (
          <span key={day} className="text-xs text-muted" aria-hidden>
            {day}
          </span>
        ))}
        {days.map((day, index) => {
          const block = getBlockOn(blocks, day)
          return (
            <button
              key={day}
              type="button"
              style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
              aria-label={`${Number(day.slice(8))} ${title}: ${block ? BLOCK_KINDS[block.kind] : 'free'}`}
              aria-pressed={chosen === day}
              onClick={() => setChosen(day)}
              className={`grid min-h-11 place-items-center rounded-lg text-sm font-semibold ring-ink aria-pressed:ring-2 ${block ? LOOKS[block.kind] : 'border border-line bg-white'}`}
            >
              {Number(day.slice(8))}
            </button>
          )
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {Object.entries(BLOCK_KINDS).map(([kind, label]) => (
          <li key={kind} className="flex items-center gap-1.5">
            <span className={`size-3.5 rounded ${LOOKS[kind as CalendarBlock['kind']]}`} aria-hidden />
            {label}
          </li>
        ))}
      </ul>
      {chosen && (
        <div className="mt-3 rounded-xl bg-canvas p-3 text-[15px]" role="status">
          {onDay.length === 0
            ? 'Free all day.'
            : onDay.map(({ id, kind, startsAt, endsAt, note, bookingId }) => (
                <p key={id}>
                  <strong>{BLOCK_KINDS[kind]}</strong> {bookingId} {formatDateTime(startsAt)} to {formatDateTime(endsAt)}
                  {note && `, ${note}`}
                </p>
              ))}
        </div>
      )}
    </div>
  )
}
