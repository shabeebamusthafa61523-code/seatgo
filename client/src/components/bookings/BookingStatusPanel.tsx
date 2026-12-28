import { CircleCheck, CircleX, Clock3, Flag, type LucideIcon } from 'lucide-react'
import type { Booking, BookingStatus } from '@/types/booking'

const PANELS: Record<
  BookingStatus,
  { icon: LucideIcon; className: string; title: string; body: (driver: string) => string }
> = {
  requested: {
    icon: Clock3,
    className: 'bg-accent-soft text-accent-ink',
    title: 'Request sent',
    body: (driver) => `Waiting for ${driver} to accept. This usually takes a moment.`,
  },
  confirmed: {
    icon: CircleCheck,
    className: 'bg-primary text-white',
    title: 'You’re booked',
    body: (driver) => `${driver} accepted your request. Be at the pickup point 10 minutes early.`,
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

export function BookingStatusPanel({ booking }: { booking: Booking }) {
  const { icon: Icon, className, title, body } = PANELS[booking.status]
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
