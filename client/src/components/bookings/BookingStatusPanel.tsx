import { CircleCheck, CircleX, Clock3, Flag, Navigation, type LucideIcon } from 'lucide-react'
import type { Booking, BookingStatus } from '@/types/booking'

interface Panel {
  icon: LucideIcon
  className: string
  title: string
  body: (driver: string) => string
}

const PANELS: Record<BookingStatus | 'travelling', Panel> = {
  requested: {
    icon: Clock3,
    className: 'bg-accent-soft text-accent-ink',
    title: 'Request sent',
    body: (driver) => `Waiting for ${driver} to accept. The answer will appear here.`,
  },
  confirmed: {
    icon: CircleCheck,
    className: 'bg-primary text-white',
    title: 'You’re booked',
    body: (driver) => `${driver} accepted your request. Be at the pickup point 10 minutes early.`,
  },
  travelling: {
    icon: Navigation,
    className: 'bg-accent-soft text-accent-ink',
    title: 'Your ride has started',
    body: (driver) => `${driver} is on the way.`,
  },
  completed: {
    icon: Flag,
    className: 'bg-mint text-primary-dark',
    title: 'Ride completed',
    body: (driver) => `You travelled with ${driver}.`,
  },
  cancelled: {
    icon: CircleX,
    className: 'bg-danger-soft text-danger',
    title: 'Booking cancelled',
    body: () => 'Your seat was released. You have nothing to pay.',
  },
}

function getPanel({ status, rideStatus, cancelledBy }: Booking): Panel {
  if (status === 'confirmed' && rideStatus === 'active') return PANELS.travelling
  if (status === 'cancelled' && cancelledBy === 'driver') {
    return {
      ...PANELS.cancelled,
      body: (driver) => `${driver} could not take this booking. You have nothing to pay.`,
    }
  }
  if (status === 'cancelled' && cancelledBy === 'admin') {
    return {
      ...PANELS.cancelled,
      body: () => 'SeatGo cancelled this ride. You have nothing to pay.',
    }
  }
  return PANELS[status]
}

export function BookingStatusPanel({ booking }: { booking: Booking }) {
  const { icon: Icon, className, title, body } = getPanel(booking)
  return (
    <div
      role="status"
      className={`flex items-start gap-4 rounded-card p-5 transition-colors duration-500 ${className}`}
    >
      <Icon className="size-8 shrink-0" aria-hidden />
      <div>
        <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
        <p className="mt-0.5 text-[15px]">{body(booking.ride.driver.name)}</p>
      </div>
    </div>
  )
}
