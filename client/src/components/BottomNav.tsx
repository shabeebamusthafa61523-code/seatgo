import { NavLink } from 'react-router-dom'
import { NAVIGATION, type Role } from '@/components/navItems'

export function BottomNav({ role }: { role: Role }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="mx-auto grid max-w-lg auto-cols-fr grid-flow-col">
        {NAVIGATION[role].map(({ to, label, icon: Icon, Badge }, index) => (
          <li key={to}>
            <NavLink
              to={to}
              end={index === 0}
              className="group flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-muted transition-colors aria-[current=page]:text-primary-dark"
            >
              <span className="relative rounded-full px-3.5 py-1 transition-colors group-aria-[current=page]:bg-mint">
                <Icon className="size-[22px]" aria-hidden />
                {Badge && <Badge className="-top-0.5 right-1" />}
              </span>
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
