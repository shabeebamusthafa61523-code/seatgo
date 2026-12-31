import { Mail, MapPin, Phone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { env } from '@/config/env'
import { isAvailable } from '@/config/services'
import { getServicePath, SERVICES } from '@/data/services'

const LINK = 'flex min-h-11 items-center gap-2 font-semibold hover:text-primary-dark hover:underline'

const COMPANY = [
  ['About', '/about'],
  ['Log in', '/login'],
  ['Register', '/register'],
  ['Drive with SeatGo', '/become-driver'],
] as const

export function Footer() {
  const { supportEmail, supportPhone } = env

  return (
    <footer className="mt-16 border-t border-line lg:mt-24">
      <div className="mx-auto grid max-w-6xl gap-x-8 gap-y-8 px-4 pt-10 pb-6 text-sm sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.6fr_1fr_1fr_1.2fr]">
        <div>
          <p className="text-[22px] font-extrabold tracking-tight">
            Seat<span className="text-primary">Go</span>
          </p>
          <p className="mt-2 text-base font-bold">More Than Just Rides.</p>
          <p className="max-w-60 text-muted">One Platform for Every Transportation Need.</p>
        </div>
        <nav aria-label="Services">
          <h2 className="font-bold text-muted">Services</h2>
          <ul>
            {SERVICES.map((service) => (
              <li key={service.id}>
                <Link to={getServicePath(service)} className={LINK}>
                  {service.name}
                  {!isAvailable(service.id) && <span className="text-xs text-accent-ink">Soon</span>}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="SeatGo">
          <h2 className="font-bold text-muted">SeatGo</h2>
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
          <h2 className="font-bold text-muted">Contact</h2>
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
          <p className="flex min-h-11 items-center gap-2 font-semibold">
            <MapPin className="size-4 shrink-0" aria-hidden />
            Kerala, India
          </p>
        </div>
      </div>
      <p className="mx-auto max-w-6xl px-4 pb-6 text-sm text-muted sm:px-6">
        © {new Date().getFullYear()} SeatGo
      </p>
    </footer>
  )
}
