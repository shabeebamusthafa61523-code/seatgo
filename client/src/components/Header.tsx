import { Link, NavLink } from 'react-router-dom'
import { Logo } from '@/components/brand/Logo'
import { NAVIGATION, type Role } from '@/components/navItems'
import { NotificationsLink } from '@/components/NotificationsLink'
import { Badge } from '@/components/ui/Badge'

/** Top navigation for tablets and desktops. Phones use BottomNav. */
export function Header({ role }: { role: Role }) {
  const items = NAVIGATION[role]

  return (
    <header className="sticky top-0 z-40 hidden border-b border-line bg-white md:block">
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between px-6">
        <Link to={items[0].to} aria-label="SeatGo home" className="flex min-h-12 items-center gap-3">
          <Logo />
          {role === 'driver' && <Badge tone="green">Driver</Badge>}
          {role === 'admin' && <Badge tone="green">Admin</Badge>}
        </Link>
        <nav aria-label="Main">
          <ul className="flex items-center gap-1">
            {items.map(({ to, label, Badge: Count }, index) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={index === 0}
                  className={`flex min-h-11 items-center rounded-xl text-sm font-semibold text-muted transition hover:bg-mint aria-[current=page]:bg-mint aria-[current=page]:text-primary-dark ${items.length > 5 ? 'px-2 lg:px-3.5' : 'px-3.5'}`}
                >
                  <span className="relative">
                    {label}
                    {Count && <Count className="-top-2 -right-3.5" />}
                  </span>
                </NavLink>
              </li>
            ))}
            {role !== 'passenger' && (
              <li>
                <NotificationsLink to={`/${role}/notifications`} className="text-muted hover:bg-mint" />
              </li>
            )}
          </ul>
        </nav>
      </div>
    </header>
  )
}
