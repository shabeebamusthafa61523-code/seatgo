import { NavLink } from 'react-router-dom'

export type ServiceNavItem = [label: string, to: string]

/** The pages of one part of a service. The shared menu stays as it is. */
export function ServiceNav({ label, items }: { label: string; items: ServiceNavItem[] }) {
  return (
    <nav aria-label={label} className="border-b border-line bg-white">
      <ul className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 sm:px-5">
        {items.map(([name, to], index) => (
          <li key={to} className="shrink-0">
            <NavLink
              to={to}
              end={index === 0}
              className="flex min-h-12 items-center border-b-2 border-transparent px-3 text-sm font-semibold text-muted transition hover:text-ink aria-[current=page]:border-primary aria-[current=page]:text-primary-dark"
            >
              {name}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
