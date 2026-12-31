import {
  BadgeCheck,
  CircleCheck,
  Flag,
  IndianRupee,
  LayoutGrid,
  ListChecks,
  SquarePen,
  Ticket,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { Footer } from '@/components/home/Footer'
import { MobilityScene } from '@/components/home/MobilityScene'
import { SafetySection } from '@/components/home/SafetySection'
import { ServiceShowcase } from '@/components/home/ServiceShowcase'
import { ButtonLink } from '@/components/ui/Button'
import { RIDES_PATH } from '@/data/services'
import { useServiceAvailability } from '@/hooks/useServiceAvailability'

const CONTAINER = 'mx-auto max-w-7xl px-4 sm:px-6'
const HEADING = 'text-2xl font-bold tracking-tight text-balance lg:text-3xl'

interface Item {
  icon: LucideIcon
  title: string
  body: string
}

const REASONS: Item[] = [
  { icon: UserRound, title: 'Several services, one account', body: 'Book a seat or a truck with the same sign-in.' },
  { icon: ListChecks, title: 'Booking in a few steps', body: 'Choose where and when, then send your request.' },
  { icon: BadgeCheck, title: 'Checked drivers', body: 'Drivers are verified before they can take a booking.' },
  { icon: IndianRupee, title: 'Prices before you commit', body: 'See the fare or choose a quote up front.' },
  { icon: Ticket, title: 'Bookings you can manage', body: 'Follow or cancel in one place, with updates.' },
]

const STEPS: Item[] = [
  { icon: LayoutGrid, title: 'Choose a service', body: 'A seat for you, or a vehicle for your goods.' },
  { icon: SquarePen, title: 'Enter the details', body: 'Tell us where, when and what you need.' },
  { icon: CircleCheck, title: 'Get confirmed', body: 'A driver accepts, and you both get the details.' },
  { icon: Flag, title: 'Go, then pay', body: 'You pay the driver directly. SeatGo does not take payments yet.' },
]

export function HomePage() {
  return (
    <>
      <Hero />

      <section
        id="services"
        aria-labelledby="services-title"
        className={`${CONTAINER} scroll-mt-16 py-14 lg:py-20`}
      >
        <h2 id="services-title" className={HEADING}>
          One Platform for Every Transportation Need.
        </h2>
        <p className="mt-2 mb-8 text-muted">Choose what you need.</p>
        <ServiceShowcase />
      </section>

      <section
        aria-labelledby="why-title"
        className={`${CONTAINER} grid gap-6 pb-14 lg:grid-cols-[1fr_2fr] lg:gap-12 lg:pb-20`}
      >
        <h2 id="why-title" className={HEADING}>
          Why choose SeatGo?
        </h2>
        <dl className="divide-y divide-line border-y border-line">
          {REASONS.map(({ icon: Icon, title, body }) => (
            <div key={title} className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-2">
              <dt className="flex items-center gap-3 font-bold">
                <Icon className="size-5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden />
                {title}
              </dt>
              <dd className="pl-8 text-muted sm:pl-0">{body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <SafetySection />

      <section aria-labelledby="how-title" className={`${CONTAINER} py-14 lg:py-20`}>
        <h2 id="how-title" className={HEADING}>
          How SeatGo works
        </h2>
        <ol className="mt-8 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, body }, index) => (
            <li key={title} className="border-t border-line pt-5">
              <div className="flex items-center justify-between text-primary">
                <span className="text-sm font-bold">{index + 1}</span>
                <Icon className="size-5" strokeWidth={1.75} aria-hidden />
              </div>
              <h3 className="mt-3 font-bold">{title}</h3>
              <p className="mt-1 text-muted">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <StartBanner />
      <Footer />
    </>
  )
}

function Hero() {
  const hasRides = useServiceAvailability()('rides') !== 'paused'

  return (
    <section aria-labelledby="hero-title" className="overflow-hidden bg-primary-deep text-white">
      <div className={`${CONTAINER} pt-10 pb-10 sm:pt-14 sm:pb-6 lg:pt-20`}>
        <h1 id="hero-title" className="text-4xl leading-[1.1] font-bold tracking-tight sm:text-5xl lg:text-6xl">
          More Than Just <span className="text-accent">Rides.</span>
        </h1>
        <p className="mt-4 max-w-xl text-white/85 sm:text-lg">
          Everyday journeys, goods transportation, roadside assistance and vehicle rentals, all in one place.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          {hasRides && (
            <ButtonLink to={RIDES_PATH} variant="accent" className="focus-visible:outline-white">
              Book a Ride
            </ButtonLink>
          )}
          <ButtonLink
            to="/#services"
            className="bg-transparent ring-1 ring-white/40 ring-inset hover:bg-white/10 focus-visible:outline-white"
          >
            Explore Services
          </ButtonLink>
        </div>
      </div>
      <MobilityScene />
    </section>
  )
}

/** Offers only what can be booked now. */
function StartBanner() {
  const getAvailability = useServiceAvailability()
  const hasRides = getAvailability('rides') !== 'paused'
  const hasGoods = getAvailability('goods') !== 'paused'

  if (!hasRides && !hasGoods) return null

  return (
    <section aria-labelledby="start-title" className={`${CONTAINER} pb-14 lg:pb-20`}>
      <div className="flex flex-col gap-6 rounded-2xl bg-accent p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between lg:px-10">
        <h2 id="start-title" className={HEADING}>
          What do you need to move today?
        </h2>
        <div className="flex flex-wrap gap-3">
          {hasRides && (
            <ButtonLink to={RIDES_PATH} className="bg-primary-deep">
              Book a Ride
            </ButtonLink>
          )}
          {hasGoods && (
            <ButtonLink to="/goods/new" variant="secondary" className="bg-white">
              Transport Goods
            </ButtonLink>
          )}
        </div>
      </div>
    </section>
  )
}
