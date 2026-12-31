import {
  CircleCheck,
  CircleX,
  Clock3,
  Flag,
  PackageCheck,
  Truck,
  type LucideIcon,
} from 'lucide-react'
import { formatDateTime } from '@/lib/goods'
import type { GoodsBooking } from '@/types/goods'

interface Panel {
  icon: LucideIcon
  tone: string
  title: string
  body: string
}

const WAITING = 'bg-accent-soft text-accent-ink'
const GOOD = 'bg-primary text-white'
const DONE = 'bg-mint text-primary-dark'
const BAD = 'bg-danger-soft text-danger'

function getPanel(booking: GoodsBooking): Panel {
  const { status, openUntil, isExpired, cancelledBy, previousDrivers } = booking
  const driver = booking.driver?.name ?? 'Your driver'
  if (isExpired) {
    return {
      icon: Clock3,
      tone: BAD,
      title: 'No driver was found in time',
      body: 'Drivers no longer see this booking. Cancel it and book again.',
    }
  }
  const until = `Drivers can answer until ${formatDateTime(openUntil)}.`
  const gaveUp = previousDrivers.at(-1)
  const again = gaveUp ? `${gaveUp.name} had to give up this job, so other drivers can take it. ` : ''

  switch (status) {
    case 'requested':
      return { icon: Clock3, tone: WAITING, title: 'Waiting for a driver', body: again + until }
    case 'quotation_pending':
      return { icon: Clock3, tone: WAITING, title: 'Waiting for quotes', body: again + until }
    case 'quotation_received':
      return {
        icon: Clock3,
        tone: WAITING,
        title: 'You have quotes',
        body: `${again}Compare them below and choose one. ${until}`,
      }
    case 'confirmed':
    case 'driver_assigned':
      return {
        icon: CircleCheck,
        tone: GOOD,
        title: 'You have a driver',
        body: `${driver} will pick up your goods.`,
      }
    case 'driver_arrived':
      return {
        icon: Truck,
        tone: GOOD,
        title: 'Your driver is at the pickup',
        body: `Hand your goods to ${driver}.`,
      }
    case 'goods_picked_up':
      return {
        icon: PackageCheck,
        tone: GOOD,
        title: 'Your goods are picked up',
        body: `${driver} has your goods and will set off.`,
      }
    case 'in_transit':
      return {
        icon: Truck,
        tone: GOOD,
        title: 'Your goods are on the way',
        body: `${driver} is driving to the delivery address.`,
      }
    case 'delivered':
      return {
        icon: PackageCheck,
        tone: WAITING,
        title: 'Your goods are delivered',
        body: 'Check that everything arrived, then confirm below.',
      }
    case 'completed':
      return { icon: Flag, tone: DONE, title: 'Completed', body: `Delivered by ${driver}.` }
    case 'cancelled':
      return {
        icon: CircleX,
        tone: BAD,
        title: 'Booking cancelled',
        body:
          cancelledBy === 'customer'
            ? 'You cancelled this booking.'
            : 'SeatGo cancelled this booking.',
      }
  }
}

export function GoodsStatusPanel({ booking }: { booking: GoodsBooking }) {
  const { icon: Icon, tone, title, body } = getPanel(booking)
  return (
    <div
      role="status"
      className={`flex items-start gap-4 rounded-card p-5 transition-colors duration-500 ${tone}`}
    >
      <Icon className="size-8 shrink-0" aria-hidden />
      <div>
        <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
        <p className="mt-0.5 text-[15px]">{body}</p>
        {booking.cancelReason && <p className="mt-1 text-[15px]">“{booking.cancelReason}”</p>}
      </div>
    </div>
  )
}
