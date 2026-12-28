import { CarFront, ChevronRight, Ticket } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Role } from '@/components/navItems'

const TARGETS = {
  driver: { path: '/driver', icon: CarFront, title: 'Drive with SeatGo', body: 'Open the driver app' },
  passenger: { path: '/', icon: Ticket, title: 'Travel with SeatGo', body: 'Open the passenger app' },
}

/** Moves between the passenger and driver sides of the app. */
export function RoleSwitchLink({ to }: { to: Role }) {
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
