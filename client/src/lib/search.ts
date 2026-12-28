import { isPlaceId } from '@/data/places'
import { isIsoDate, today } from '@/lib/date'
import type { SearchQuery } from '@/types/ride'

export const MAX_PASSENGERS = 6

export function buildSearchPath({ from, to, date, passengers }: SearchQuery): string {
  const params = new URLSearchParams({ from, to, date, passengers: String(passengers) })
  return `/rides?${params}`
}

/** Reads a search from the URL. Returns null when the route is missing or invalid. */
export function parseSearch(params: URLSearchParams): SearchQuery | null {
  const from = params.get('from')
  const to = params.get('to')
  const date = params.get('date')
  if (!isPlaceId(from) || !isPlaceId(to) || from === to) return null

  return {
    from,
    to,
    date: isIsoDate(date) && date >= today() ? date : today(),
    passengers: parsePassengers(params.get('passengers')),
  }
}

export function parsePassengers(value: string | null): number {
  const count = Number(value)
  return Number.isInteger(count) && count >= 1 && count <= MAX_PASSENGERS ? count : 1
}
