import { Mail, MapPin, Phone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { env } from '@/config/env'
import { getServicePath, SERVICES } from '@/data/services'
import { useServiceAvailability } from '@/hooks/useServiceAvailability'

const LINK = 'flex min-h-11 items-center gap-2 text-muted hover:text-primary-dark hover:underline'

const COMPANY = [
  ['About', '/about'],
  ['Log in', '/login'],
  ['Register', '/register'],
  ['Drive with SeatGo', '/become-driver'],
] as const

export function Footer() {
  const { supportEmail, supportPhone } = env
  const getAvailability = useServiceAvailability()

  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-7xl gap-x-8 gap-y-8 px-4 pt-12 pb-8 text-sm sm:grid-cols-2 sm:px-6 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <p className="text-[22px] font-extrabold tracking-tight">
            Seat<span className="text-primary">Go</span>
          </p>
          <p className="mt-3 font-bold">More Than Just Rides.</p>
          <p className="mt-1 text-muted">One Platform for Every Transportation Need.</p>
        </div>
        <nav aria-label="Services">
          <h2 className="mb-1 font-bold">Services</h2>
          <ul>
            {SERVICES.map((service) => (
              <li key={service.id}>
                <Link to={getServicePath(service)} className={LINK}>
                  {service.name}
                  {getAvailability(service.id) === 'soon' && <span className="text-xs text-accent-ink">Soon</span>}
                  {getAvailability(service.id) === 'paused' && (
                    <span className="text-xs text-accent-ink">Unavailable</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="SeatGo">
          <h2 className="mb-1 font-bold">SeatGo</h2>
          <ul>
            {COMPANY.map(([label, to]) => (
              <li key={to}>
                <Link to={to} className={LINK}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h2 className="mb-1 font-bold">Contact</h2>
          {supportEmail && (
            <a href={`mailto:${supportEmail}`} className={LINK}>
              <Mail className="size-4 shrink-0" aria-hidden />
              {supportEmail}
            </a>
          )}
          {supportPhone && (
            <a href={`tel:${supportPhone.replace(/\s/g, '')}`} className={LINK}>
              <Phone className="size-4 shrink-0" aria-hidden />
              {supportPhone}
            </a>
          )}
          <p className="flex min-h-11 items-center gap-2 text-muted">
            <MapPin className="size-4 shrink-0" aria-hidden />
            Kerala, India
          </p>
        </div>
      </div>
      <p className="mx-auto max-w-7xl px-4 pb-8 text-sm text-muted sm:px-6">
        © {new Date().getFullYear()} SeatGo
      </p>
    </footer>
  )
}
