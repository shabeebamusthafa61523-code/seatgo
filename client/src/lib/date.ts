const DAY_MS = 86_400_000

export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function parseIsoDate(iso: string): Date {
  return new Date(`${iso}T00:00`)
}

export function isIsoDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = parseIsoDate(value)
  return !Number.isNaN(date.getTime()) && toIsoDate(date) === value
}

export function today(): string {
  return toIsoDate(new Date())
}

export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso)
  date.setDate(date.getDate() + days)
  return toIsoDate(date)
}

/** The first day worth searching: late in the evening that is tomorrow. */
export function defaultSearchDate(): string {
  return new Date().getHours() >= 20 ? addDays(today(), 1) : today()
}

/** Rides run on Indian time, wherever the person looking at them is. */
export function toTimestamp(iso: string, minutes: number): number {
  return Date.parse(`${iso}T00:00+05:30`) + minutes * 60_000
}

export function formatDay(iso: string): string {
  if (iso === today()) return 'Today'
  if (iso === addDays(today(), 1)) return 'Tomorrow'
  return parseIsoDate(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

/** Day, month and year, for records that may be old. */
export function formatFullDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatWeekday(iso: string): string {
  return parseIsoDate(iso).toLocaleDateString('en-IN', { weekday: 'short' })
}

export function formatTime(minutes: number): string {
  const hours = Math.floor(minutes / 60) % 24
  const mins = String(minutes % 60).padStart(2, '0')
  return `${hours % 12 || 12}:${mins} ${hours < 12 ? 'am' : 'pm'}`
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (!hours) return `${mins} min`
  return mins ? `${hours} h ${mins} min` : `${hours} h`
}

export function formatTimeAgo(timestamp: number): string {
  const elapsed = Date.now() - timestamp
  if (elapsed < 60_000) return 'Just now'
  if (elapsed < 3_600_000) return `${Math.floor(elapsed / 60_000)} min ago`
  if (elapsed < DAY_MS) return `${Math.floor(elapsed / 3_600_000)} h ago`
  return formatDay(toIsoDate(new Date(timestamp)))
}

export function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  return hour < 17 ? 'Good afternoon' : 'Good evening'
}
