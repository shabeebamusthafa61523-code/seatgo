import { Bell } from 'lucide-react'
import { Link } from 'react-router-dom'
import { UnreadBadge } from '@/components/UnreadBadge'

/** For the driver and admin apps, whose navigation has no room for notifications. */
export function NotificationsLink({ to, className = '' }: { to: string; className?: string }) {
  return (
    <Link
      to={to}
      aria-label="Notifications"
      className={`grid size-12 shrink-0 place-items-center rounded-xl ${className}`}
    >
      <span className="relative">
        <Bell className="size-[22px]" aria-hidden />
        <UnreadBadge />
      </span>
    </Link>
  )
}
