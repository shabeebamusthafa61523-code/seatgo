import { DetailList } from '@/components/ui/DetailList'
import { formatTrip } from '@/lib/rental'
import type { RentalBooking } from '@/types/rental'

/** The trip in words, the same for customers, operators and staff. */
export function BookingSummary({ booking }: { booking: RentalBooking }) {
  const { vehicle, startsAt, endsAt, pickup, destination, returnTo, passengers, notes, chauffeur } = booking
  const items: [string, string][] = [
    ['Vehicle', [vehicle.name, vehicle.registration].filter(Boolean).join(', ')],
    ['When', formatTrip(startsAt, endsAt)],
    ['Pickup', pickup.landmark],
  ]
  if (destination) items.push(['Going to', destination.landmark])
  if (returnTo) items.push(['Return to', returnTo.landmark])
  items.push(['Passengers', String(passengers)])
  if (chauffeur) items.push(['Chauffeur', [chauffeur.name, chauffeur.phone].filter(Boolean).join(', ')])
  if (notes) items.push(['Notes', notes])
  return <DetailList items={items} />
}
