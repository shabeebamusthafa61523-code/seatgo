import { Footer } from '@/components/home/Footer'
import { MobilityScene } from '@/components/home/MobilityScene'
import { SafetySection } from '@/components/home/SafetySection'
import { ServiceShowcase } from '@/components/home/ServiceShowcase'
import { ButtonLink } from '@/components/ui/Button'
import { isAvailable } from '@/config/services'
import { RIDES_PATH, SERVICES } from '@/data/services'

const HEADING = 'text-3xl font-extrabold tracking-tight text-balance lg:text-4xl'
const ON_DARK = 'min-h-14 px-7 text-base focus-visible:outline-white'

const REASONS = [
  ['Several services, one account', 'Book a seat for yourself and a truck for your furniture with the same sign-in.'],
  ['Booking in a few steps', 'Choose where and when, see your options, and send your request.'],
  ['Checked drivers', 'SeatGo verifies drivers for rides and for goods before they can take a booking.'],
  ['Prices before you commit', 'Fares per seat are shown up front. For goods, you see the agreed price or choose a quote.'],
  ['Bookings you can manage', 'Follow, change your mind or cancel in one place, with a notification for every update.'],
] as const

const STEPS = [
  ['Choose a service', 'A seat for you, or a vehicle for your goods.'],
  ['Enter the details', 'Tell us where, when and what you need.'],
  ['Get confirmed', 'A driver accepts, and you both get the details.'],
  ['Go, then pay', 'You pay the driver directly. SeatGo does not take payments yet.'],
] as const

function describeAvailability() {
  const soon = SERVICES.filter(({ id }) => !isAvailable(id)).map(({ name }) => name)
  return soon.length === 0
    ? 'Choose what you need. All four services are open.'
    : `Choose what you need. ${soon.join(' and ')} ${soon.length === 1 ? 'is' : 'are'} coming soon.`
}

export function HomePage() {
  return (
    <>
      <Hero />

      <section
        id="services"
        aria-labelledby="services-title"
        className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-14 sm:px-6 lg:pt-20"
      >
        <h2 id="services-title" className={HEADING}>
          One Platform for Every Transportation Need.
        </h2>
        <p className="mt-3 mb-8 max-w-xl text-lg text-muted">
          {describeAvailability()}
        </p>
        <ServiceShowcase />
      </section>

      <section
        aria-labelledby="why-title"
        className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_1.5fr] lg:gap-16 lg:py-24"
      >
        <h2 id="why-title" className={HEADING}>
          Why choose SeatGo?
        </h2>
        <dl className="divide-y divide-line border-y border-line">
          {REASONS.map(([title, body]) => (
            <div key={title} className="grid gap-1 py-5 sm:grid-cols-[1fr_1.4fr] sm:gap-6">
              <dt className="font-bold">{title}</dt>
              <dd className="text-muted">{body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <SafetySection />

      <section aria-labelledby="how-title" className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 lg:pt-24">
        <h2 id="how-title" className={HEADING}>
          How SeatGo works
        </h2>
        <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([title, body], index) => (
            <li key={title} className="border-t-4 border-primary pt-4">
              <span className="text-sm font-bold text-primary-dark">Step {index + 1}</span>
              <h3 className="mt-1 text-lg font-bold">{title}</h3>
              <p className="mt-1 text-muted">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="start-title" className="mx-auto mt-16 max-w-6xl px-4 sm:px-6 lg:mt-24">
        <div className="flex flex-col gap-6 rounded-3xl bg-accent p-6 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
          <h2 id="start-title" className="max-w-md text-3xl font-extrabold tracking-tight text-balance text-ink">
            What do you need to move today?
          </h2>
          <div className="flex flex-col gap-3 sm:flex-row">
            <ButtonLink to={RIDES_PATH} className="min-h-14 bg-primary-deep px-7 text-base">
              Book a Ride
            </ButtonLink>
            <ButtonLink to="/goods/new" variant="secondary" className="min-h-14 bg-white px-7 text-base">
              Transport Goods
            </ButtonLink>
          </div>
        </div>
      </section>

      <Footer />
    </>
  )
}

function Hero() {
  return (
    <section aria-labelledby="hero-title" className="overflow-hidden bg-primary-deep text-white">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 pt-9 pb-7 sm:px-6 sm:pt-14 sm:pb-4 lg:grid-cols-[1.35fr_1fr] lg:items-end lg:gap-12 lg:pt-20">
        <h1
          id="hero-title"
          className="text-[44px] leading-[1.02] font-extrabold tracking-[-0.035em] sm:text-7xl lg:text-[88px]"
        >
          More Than <br />
          Just <span className="text-accent">Rides.</span>
        </h1>
        <div className="lg:pb-2">
          <p className="max-w-lg text-lg text-white/90">
            From everyday journeys and goods transportation to roadside assistance and vehicle rentals,
            everything you need to move is now in one place.
          </p>
          <div className="mt-6 flex flex-col gap-3 min-[420px]:flex-row">
            <ButtonLink to="/#services" variant="accent" className={ON_DARK}>
              Explore Services
            </ButtonLink>
            <ButtonLink
              to={RIDES_PATH}
              className={`${ON_DARK} bg-transparent ring-2 ring-white/50 ring-inset hover:bg-white/10`}
            >
              Book a Ride
            </ButtonLink>
          </div>
        </div>
      </div>
      <MobilityScene />
    </section>
  )
}
