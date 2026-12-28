import { useRef } from 'react'
import { CalendarDays } from 'lucide-react'
import { addDays, formatDay, today } from '@/lib/date'

const MAX_DAYS_AHEAD = 30

interface DateSelectorProps {
  value: string
  onChange: (date: string) => void
}

const OPTION =
  'flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-line px-1 text-sm whitespace-nowrap font-semibold transition hover:border-primary aria-pressed:border-primary aria-pressed:bg-mint aria-pressed:text-primary-dark'

export function DateSelector({ value, onChange }: DateSelectorProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const start = today()
  const quickDates = [start, addDays(start, 1)]
  const isCustom = !quickDates.includes(value)

  return (
    <div role="group" aria-label="Travel date" className="grid grid-cols-3 gap-2">
      {quickDates.map((date) => (
        <button
          key={date}
          type="button"
          aria-pressed={date === value}
          onClick={() => onChange(date)}
          className={OPTION}
        >
          {formatDay(date)}
        </button>
      ))}
      <div className="relative">
        <button
          type="button"
          aria-pressed={isCustom}
          onClick={() => inputRef.current?.showPicker()}
          className={`${OPTION} w-full`}
        >
          {isCustom ? (
            formatDay(value)
          ) : (
            <>
              <CalendarDays className="size-4 shrink-0" aria-hidden />
              Pick date
            </>
          )}
        </button>
        <input
          ref={inputRef}
          type="date"
          tabIndex={-1}
          aria-hidden
          min={start}
          max={addDays(start, MAX_DAYS_AHEAD)}
          value={value}
          onChange={(event) => event.target.value && onChange(event.target.value)}
          className="pointer-events-none absolute inset-0 size-full opacity-0"
        />
      </div>
    </div>
  )
}
