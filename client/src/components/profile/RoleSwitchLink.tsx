import { CarFront, ChevronRight, Ticket, Truck } from 'lucide-react'
import { Link } from 'react-router-dom'

const TARGETS = {
  driver: { path: '/driver', icon: CarFront, title: 'Drive with SeatGo', body: 'Open the driver app' },
  passenger: { path: '/', icon: Ticket, title: 'Travel with SeatGo', body: 'Open the passenger app' },
  goods: { path: '/driver/goods', icon: Truck, title: 'Goods transport', body: 'Carry goods with your own vehicle' },
}

/** Moves between the passenger, driver and goods transport sides of the app. */
export function RoleSwitchLink({ to }: { to: keyof typeof TARGETS }) {
  const { path, icon: Icon, title, body } = TARGETS[to]
  return (
    <Link
      to={path}
      className="flex min-h-20 items-center gap-4 rounded-card bg-white p-4 shadow-card transition hover:shadow-raised sm:p-5"
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink">
        <Icon className="size-6" aria-hidden />
      </span>
      <span className="flex-1">
        <span className="block font-bold">{title}</span>
        <span className="block text-sm text-muted">{body}</span>
      </span>
      <ChevronRight className="size-5 text-muted" aria-hidden />
    </Link>
  )
}
