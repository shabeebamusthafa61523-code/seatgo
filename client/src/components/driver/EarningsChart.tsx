import { formatDay, formatWeekday } from '@/lib/date'
import { formatRupees } from '@/lib/format'

export interface DayEarnings {
  date: string
  amount: number
}

/** One bar per day. Hover, focus or tap a bar to read its value. */
export function EarningsChart({ days }: { days: DayEarnings[] }) {
  const highest = Math.max(...days.map(({ amount }) => amount), 1)
  const best = days.findIndex(({ amount }) => amount === highest)

  return (
    <div role="group" aria-label="Estimated earnings per day" className="flex h-44">
      {days.map(({ date, amount }, index) => (
        <button
          key={date}
          type="button"
          aria-label={`${formatDay(date)}: ${formatRupees(amount)}`}
          className="group flex min-w-0 flex-1 cursor-default flex-col rounded-lg outline-offset-0"
        >
          <span className="relative flex w-full flex-1 items-end justify-center border-b border-[#c3cdc8] pt-8">
            <span
              className="relative block w-6 rounded-t-[4px] bg-primary transition-colors group-hover:bg-primary-dark group-focus:bg-primary-dark"
              style={{ height: `${(amount / highest) * 100}%` }}
            >
              {index === best && (
                <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 text-xs font-bold text-ink group-hover:invisible group-focus:invisible">
                  {formatRupees(amount)}
                </span>
              )}
              <span
                className={`pointer-events-none invisible absolute bottom-full z-10 mb-1.5 rounded-lg bg-ink px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white group-hover:visible group-focus:visible ${index === 0 ? 'left-0' : index === days.length - 1 ? 'right-0' : 'left-1/2 -translate-x-1/2'}`}
              >
                {formatDay(date)}: {formatRupees(amount)}
              </span>
            </span>
          </span>
          <span className="pt-2 text-center text-xs text-muted">{formatWeekday(date)}</span>
        </button>
      ))}
    </div>
  )
}
