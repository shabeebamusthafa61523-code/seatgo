import type { RentalSearch } from '@/types/rental'

const NUMBERS = ['startsAt', 'endsAt', 'passengers', 'maxPrice', 'minRating', 'page'] as const
const TEXTS = ['pickup', 'destination', 'category', 'transmission'] as const
const SWITCHES = ['hasAc', 'onlyAvailable'] as const

/** Puts a search in the address, so that it can be shared and survives going back. */
export function toParams(values: Record<string, unknown>): string {
  const params = new URLSearchParams()
  for (const [name, value] of Object.entries(values)) {
    if (value !== undefined && value !== '' && value !== false) params.set(name, String(value))
  }
  return params.toString()
}

export function readSearch(params: URLSearchParams): Partial<RentalSearch> {
  const search: Record<string, unknown> = {}
  for (const name of NUMBERS) {
    const value = Number(params.get(name))
    if (Number.isFinite(value) && value > 0) search[name] = value
  }
  for (const name of TEXTS) if (params.get(name)) search[name] = params.get(name)
  for (const name of SWITCHES) if (params.get(name) === 'true') search[name] = true
  return search
}

/** Without a place and times there is nothing to look for. */
export const isComplete = (search: Partial<RentalSearch>): search is Omit<RentalSearch, 'page'> =>
  Boolean(search.pickup && search.startsAt && search.endsAt && search.passengers)
