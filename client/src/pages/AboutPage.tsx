import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Footer } from '@/components/home/Footer'
import { SafetySection } from '@/components/home/SafetySection'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { isAvailable } from '@/config/services'
import { getServicePath, SERVICES } from '@/data/services'

export function AboutPage() {
  return (
    <>
      <div className="mx-auto grid max-w-6xl gap-10 px-4 pt-9 pb-14 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:pt-16 lg:pb-20">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight text-balance lg:text-5xl">
            About SeatGo
          </h1>
          <p className="mt-5 text-lg">
            SeatGo is a transportation platform for Kerala. More than just rides.
          </p>
          <p className="mt-4 text-muted">
            You can share a taxi between towns and pay only for your seat, or book a vehicle and driver
            for your goods. We are building roadside assistance and vehicle rental next, so that one
            account covers every transportation need.
          </p>
          <ButtonLink to="/become-driver" variant="secondary" className="mt-7">
            Drive with SeatGo
          </ButtonLink>
        </div>
        <section aria-labelledby="about-services">
          <h2 id="about-services" className="text-xl font-bold">
            Our services
          </h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {SERVICES.map((service) => (
              <li key={service.id}>
                <Link to={getServicePath(service)} className="flex items-center gap-4 py-4 hover:text-primary-dark">
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{service.name}</span>
                    <span className="block text-sm text-muted">{service.description}</span>
                  </span>
                  {isAvailable(service.id) ? (
                    <Badge tone="green">Available</Badge>
                  ) : (
                    <Badge tone="amber">Coming soon</Badge>
                  )}
                  <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <SafetySection />
      <Footer />
    </>
  )
}
