/** SeatGo works in Indian time, wherever the person looking at the screen is. */
const IST_MS = 19_800_000

/** Reads the value of a datetime-local field. */
export const fromDateTimeInput = (value: string) => Date.parse(`${value}:00+05:30`)

export const toDateTimeInput = (timestamp: number) =>
  new Date(timestamp + IST_MS).toISOString().slice(0, 16)

export function formatDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(timestamp)
}

/** YYYY-MM-DD in India. */
export const toIstDate = (timestamp: number) => toDateTimeInput(timestamp).slice(0, 10)

export function formatRemaining(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

const HOUR_MS = 3_600_000
export function formatPeriod(startsAt: number, endsAt: number): string {
  const hours = Math.round((endsAt - startsAt) / HOUR_MS)
  const days = Math.floor(hours / 24)
  const rest = hours % 24
  return [days && `${days} day${days === 1 ? '' : 's'}`, rest && `${rest} hour${rest === 1 ? '' : 's'}`]
    .filter(Boolean)
    .join(' ')
}
