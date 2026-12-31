import { findConflict } from '@/lib/rental'
import type { CalendarBlock } from '@/types/rental'

const DAY_MS = 86_400_000
/** Midnight in India. */
const startOf = (day: string) => Date.parse(`${day}T00:00:00+05:30`)

export function shiftMonth(month: string, by: number): string {
  const [year = 0, number = 1] = month.split('-').map(Number)
  return new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7)
}

/** The days of a month, and how many weekdays come before the first when weeks start on Monday. */
export function getMonthDays(month: string): { days: string[]; offset: number } {
  const [year = 0, number = 1] = month.split('-').map(Number)
  const count = new Date(Date.UTC(year, number, 0)).getUTCDate()
  return {
    days: Array.from({ length: count }, (_, index) => `${month}-${String(index + 1).padStart(2, '0')}`),
    offset: (new Date(Date.UTC(year, number - 1, 1)).getUTCDay() + 6) % 7,
  }
}

export const getMonthRange = (month: string) => ({
  from: startOf(`${month}-01`),
  to: startOf(`${shiftMonth(month, 1)}-01`),
})

/** A booking counts before anything else that touches the same day. */
export function getBlockOn(blocks: CalendarBlock[], day: string): CalendarBlock | undefined {
  const period = { startsAt: startOf(day), endsAt: startOf(day) + DAY_MS }
  return findConflict(blocks.filter(({ kind }) => kind === 'booking'), period) ?? findConflict(blocks, period)
}
