import { getPlace } from '@/data/places'
import { formatDay, formatTime } from '@/lib/date'
import { mockRequest, readStorage, writeStorage } from '@/services/mock'
import { loadBookings } from '@/services/mockBookings'
import type { Booking } from '@/types/booking'
import type { AppNotification } from '@/types/notification'

export const READ_NOTIFICATIONS_KEY = 'seatgo-read-notifications'

function describe({ ride, seats, status }: Booking): Pick<AppNotification, 'title' | 'body'> {
  const route = `${getPlace(ride.from).name} to ${getPlace(ride.to).name}`
  const when = `${formatDay(ride.date)}, ${formatTime(ride.departure)}`
  switch (status) {
    case 'requested':
      return { title: 'Seat request sent', body: `Waiting for ${ride.driver.name} to accept. ${route}.` }
    case 'confirmed':
      return {
        title: seats === 1 ? 'Your seat is confirmed' : `Your ${seats} seats are confirmed`,
        body: `${route} with ${ride.driver.name}. ${when}.`,
      }
    case 'completed':
      return { title: 'Ride completed', body: `You arrived in ${getPlace(ride.to).name}.` }
    case 'cancelled':
      return { title: 'Booking cancelled', body: `${route}. ${when}.` }
  }
}

function buildNotifications(): AppNotification[] {
  const readIds = new Set(readStorage<string[]>(READ_NOTIFICATIONS_KEY))
  const bookings = loadBookings()
  const items: Omit<AppNotification, 'read'>[] = bookings.map((booking) => ({
    id: `${booking.id}-${booking.status}`,
    kind: 'ride',
    createdAt: booking.updatedAt,
    to: `/bookings/${booking.id}`,
    ...describe(booking),
  }))
  items.push({
    id: 'tip-saved-places',
    kind: 'tip',
    title: 'Save the places you use most',
    body: 'Add home and work in your profile to search faster.',
    createdAt: Math.min(...bookings.map(({ requestedAt }) => requestedAt)),
    to: '/profile',
  })
  return items
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((item) => ({ ...item, read: readIds.has(item.id) }))
}

export function getNotifications(): Promise<AppNotification[]> {
  return mockRequest(buildNotifications, 300)
}

export function markNotificationsRead(ids: string[]): Promise<void> {
  return mockRequest(() => {
    const readIds = readStorage<string[]>(READ_NOTIFICATIONS_KEY) ?? []
    writeStorage(READ_NOTIFICATIONS_KEY, [...new Set([...readIds, ...ids])])
  }, 100)
}
