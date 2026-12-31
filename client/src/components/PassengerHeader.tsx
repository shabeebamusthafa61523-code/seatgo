import { useState } from 'react'
import { LayoutDashboard, LogIn, Menu, Ticket, UserRound } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { Logo } from '@/components/brand/Logo'
import { NotificationsLink } from '@/components/NotificationsLink'
import { ButtonLink } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { isAvailable } from '@/config/services'
import { getServicePath, SERVICES } from '@/data/services'
import { useAuthStore } from '@/stores/auth.store'

const ICON_LINK =
  'grid size-12 shrink-0 place-items-center rounded-xl text-muted transition hover:bg-mint aria-[current=page]:bg-mint aria-[current=page]:text-primary-dark'

/** The services. Wide screens show them in a row, others in a menu. */
export function PassengerHeader() {
  const [isOpen, setIsOpen] = useState(false)
  const isGuest = useAuthStore(({ status }) => status === 'guest')
  const close = () => setIsOpen(false)

  return (
    <header className="z-40 border-b border-line bg-white md:sticky md:top-0">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 md:h-[72px]">
        <Link to="/" aria-label="SeatGo home" className="flex min-h-12 items-center">
          <Logo />
        </Link>
        <nav aria-label="SeatGo services" className="hidden xl:block">
          <MainLinks className="flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-muted transition hover:bg-mint aria-[current=page]:bg-mint aria-[current=page]:text-primary-dark" listClassName="flex items-center" />
        </nav>
        <div className="flex items-center gap-1">
          {isGuest ? (
            <div className="hidden items-center gap-1 sm:flex">
              <Link
                to="/login"
                className="flex min-h-12 items-center rounded-xl px-4 text-[15px] font-bold text-primary-dark transition hover:bg-mint"
              >
                Log in
              </Link>
              <ButtonLink to="/register">Register</ButtonLink>
            </div>
          ) : (
            <div className="hidden items-center md:flex">
              <NavLink to="/my-rides" aria-label="My Rides" title="My Rides" className={ICON_LINK}>
                <Ticket className="size-[22px]" aria-hidden />
              </NavLink>
              <NotificationsLink to="/notifications" className="text-muted hover:bg-mint" />
              <NavLink to="/profile" aria-label="Profile" title="Profile" className={ICON_LINK}>
                <UserRound className="size-[22px]" aria-hidden />
              </NavLink>
            </div>
          )}
          <button
            type="button"
            aria-label="Menu"
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            onClick={() => setIsOpen(true)}
            className="-mr-2 grid size-12 place-items-center rounded-xl hover:bg-mint xl:hidden"
          >
            <Menu className="size-6" aria-hidden />
          </button>
        </div>
      </div>
      <Sheet open={isOpen} onClose={close} title="Menu">
        <nav aria-label="Menu">
          <MainLinks
            onClick={close}
            listClassName="divide-y divide-line"
            className="flex min-h-13 items-center justify-between gap-3 text-[17px] font-bold aria-[current=page]:text-primary-dark"
          />
        </nav>
        <AccountLinks onClick={close} />
      </Sheet>
    </header>
  )
}

interface MainLinksProps {
  className: string
  listClassName: string
  onClick?: () => void
}

function MainLinks({ className, listClassName, onClick }: MainLinksProps) {
  return (
    <ul className={listClassName}>
      <li>
        <NavLink to="/" end className={className} onClick={onClick}>
          Home
        </NavLink>
      </li>
      {SERVICES.map((service) => (
        <li key={service.id}>
          {isAvailable(service.id) ? (
            <NavLink to={getServicePath(service)} className={className} onClick={onClick}>
              {service.name}
            </NavLink>
          ) : (
            // A plain link, because its address is a part of the homepage.
            <Link to={getServicePath(service)} className={className} onClick={onClick}>
              {service.name}
              <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[11px] font-bold text-accent-ink">
                Soon
              </span>
            </Link>
          )}
        </li>
      ))}
      <li>
        <NavLink to="/about" className={className} onClick={onClick}>
          About
        </NavLink>
      </li>
    </ul>
  )
}

function AccountLinks({ onClick }: { onClick: () => void }) {
  const { status, user } = useAuthStore()
  const link = 'w-full'

  return (
    <div className="mt-5 grid gap-3">
      {status === 'guest' ? (
        <>
          <ButtonLink to="/login" variant="secondary" className={link} onClick={onClick}>
            <LogIn className="size-5" aria-hidden />
            Log in
          </ButtonLink>
          <ButtonLink to="/register" className={link} onClick={onClick}>
            Register
          </ButtonLink>
        </>
      ) : (
        <ButtonLink to="/profile" variant="secondary" className={link} onClick={onClick}>
          <UserRound className="size-5" aria-hidden />
          Profile
        </ButtonLink>
      )}
      {(['driver', 'admin'] as const).map(
        (role) =>
          user?.roles.includes(role) && (
            <ButtonLink key={role} to={`/${role}`} variant="secondary" className={link} onClick={onClick}>
              <LayoutDashboard className="size-5" aria-hidden />
              {role === 'driver' ? 'Driver dashboard' : 'Admin dashboard'}
            </ButtonLink>
          ),
      )}
    </div>
  )
}
