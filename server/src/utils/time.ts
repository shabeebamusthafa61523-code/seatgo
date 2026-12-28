/** Dates and times in the API are Indian Standard Time, which has no daylight saving. */
const IST_OFFSET_MS = 330 * 60_000
const DAY_MS = 86_400_000

const toIst = (date: Date) => new Date(date.getTime() + IST_OFFSET_MS)

/** YYYY-MM-DD in India. */
export const toIsoDate = (date: Date) => toIst(date).toISOString().slice(0, 10)

export const today = () => toIsoDate(new Date())

export const toMinutes = (date: Date) => {
  const ist = toIst(date)
  return ist.getUTCHours() * 60 + ist.getUTCMinutes()
}

/** Combines a date in India and minutes after midnight. */
export const fromIst = (isoDate: string, minutes: number) =>
  new Date(Date.parse(`${isoDate}T00:00:00Z`) - IST_OFFSET_MS + minutes * 60_000)

export const addDays = (date: Date, days: number) => new Date(date.getTime() + days * DAY_MS)

export const formatDateTime = (date: Date) =>
  date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
