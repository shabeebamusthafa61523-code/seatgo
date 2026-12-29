import { useParams } from 'react-router-dom'
import { AdminDetails } from '@/components/admin/AdminDetails'
import { BookingBadge } from '@/components/admin/badges'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { PageHeader } from '@/components/ui/PageHeader'
import { getPlace } from '@/data/places'
import { useAdminBooking } from '@/hooks/useAdmin'
import { PageContainer } from '@/layouts/PageContainer'
import { formatDay, formatFullDate, formatTime } from '@/lib/date'
import { formatRupees } from '@/lib/format'
import type { AdminBooking } from '@/types/admin'

const CANCELLED_BY = { passenger: 'The passenger', driver: 'The driver', admin: 'SeatGo' }

export function AdminBookingPage() {
  const { bookingId = '' } = useParams()
  const query = useAdminBooking(bookingId)

  return (
    <PageContainer>
      <PageHeader title="Booking" description={bookingId} backTo="/admin/bookings" />
      <AdminDetails query={query}>{(booking) => <BookingDetails booking={booking} />}</AdminDetails>
    </PageContainer>
  )
}

function BookingDetails({ booking }: { booking: AdminBooking }) {
  const { ride, passenger, driver, cancelledBy } = booking
  const items: [string, string][] = [
    ['Passenger', passenger.name],
    ['Driver', driver.name],
    ['Pickup', booking.pickup],
    ['Drop-off', booking.dropoff],
    ['Seats', String(booking.seats)],
    ['Fare', formatRupees(booking.totalFare)],
    ['Requested', formatFullDate(booking.createdAt)],
    ['Last change', formatFullDate(booking.updatedAt)],
  ]
  if (ride) {
    items.unshift(
      ['Route', `${getPlace(ride.from).name} to ${getPlace(ride.to).name}`],
      ['Departure', `${formatDay(ride.date)}, ${formatTime(ride.departure)}`],
    )
  }
  if (cancelledBy) items.push(['Cancelled by', CANCELLED_BY[cancelledBy]])

  return (
    <div className="space-y-4">
      <Card title="Details" action={<BookingBadge status={booking.status} />}>
        <DetailList items={items} />
      </Card>
      <div className="grid gap-3 sm:grid-cols-3">
        {ride && <ButtonLink to={`/admin/rides/${ride.id}`}>Open ride</ButtonLink>}
        <ButtonLink to={`/admin/users/${passenger.id}`} variant="secondary">
          Passenger
        </ButtonLink>
        <ButtonLink to={`/admin/users/${driver.id}`} variant="secondary">
          Driver
        </ButtonLink>
      </div>
    </div>
  )
}
