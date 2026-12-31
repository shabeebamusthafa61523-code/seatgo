import type { ReactNode } from 'react'
import { CalendarClock, ChevronRight, Inbox, KeyRound, Navigation, Plus, Truck, Wrench } from 'lucide-react'
import { Link } from 'react-router-dom'
import { KeralaScene } from '@/components/brand/KeralaScene'
import { Logo } from '@/components/brand/Logo'
import { DriverRideCard } from '@/components/driver/DriverRideCard'
import { RequestCard } from '@/components/driver/RequestCard'
import { VerificationBadge } from '@/components/driver/VerificationBadge'
import { NotificationsLink } from '@/components/NotificationsLink'
import { DriverPhoto } from '@/components/rides/DriverPhoto'
import { Rating } from '@/components/rides/DriverSummary'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import { Section } from '@/components/ui/Section'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { getPlace } from '@/data/places'
import { useBookingRequests, useDriverProfile, useDriverRides } from '@/hooks/useDriver'
import { getGreeting, today } from '@/lib/date'
import { departsAt, getRecentCompleted, sumEarnings } from '@/lib/driverRide'
import { formatRupees, pluralize } from '@/lib/format'
import type { BookingRequest, DriverProfile, DriverRide } from '@/types/driver'

const EARNINGS_DAYS = 30
const REQUESTS_SHOWN = 2

export function DashboardPage() {
  const profile = useDriverProfile()
  const rides = useDriverRides()
  const requests = useBookingRequests()
  const error = profile.error ?? rides.error ?? requests.error

  return (
    <>
      <Hero profile={profile.data} />
      <div className="mx-auto mt-5 max-w-6xl px-4 sm:px-6 lg:mt-8">
        {error ? (
          <ErrorState
            error={error}
            onRetry={() => {
              for (const query of [profile, rides, requests]) void query.refetch()
            }}
          />
        ) : !rides.data || !requests.data ? (
          <SkeletonList count={3} itemClassName="h-48" />
        ) : (
          <Overview rides={rides.data} requests={requests.data} />
        )}
      </div>
    </>
  )
}

function Hero({ profile }: { profile?: DriverProfile }) {
  return (
    <div className="relative isolate overflow-hidden rounded-b-[28px] bg-linear-to-b from-primary-dark to-primary text-white md:rounded-none">
      <KeralaScene className="absolute inset-x-0 bottom-0 -z-10 h-[120px] w-full lg:h-[200px]" />
      <div className="mx-auto max-w-6xl px-4 pt-4 pb-[132px] sm:px-6 md:pt-10 lg:flex lg:items-start lg:justify-between lg:pb-[190px]">
        <div>
          <div className="mb-5 flex items-center gap-3 md:hidden">
            <Logo onDark />
            <Badge tone="green">Driver</Badge>
            <NotificationsLink to="/driver/notifications" className="ml-auto bg-white/12" />
          </div>
          {profile ? (
            <Link to="/driver/profile" className="flex items-center gap-4 rounded-xl">
              <DriverPhoto driver={profile} className="size-16 ring-2 ring-white lg:size-20" />
              <span>
                <span className="block text-white/90">{getGreeting()},</span>
                <span role="heading" aria-level={1} className="block text-2xl leading-tight font-extrabold tracking-tight lg:text-4xl">
                  {profile.name}
                </span>
                <span className="mt-1.5 flex flex-wrap items-center gap-2">
                  <Rating value={profile.rating} />
                  <VerificationBadge status={profile.verificationStatus} />
                </span>
              </span>
            </Link>
          ) : (
            <div className="h-[92px]" />
          )}
        </div>
        <ButtonLink
          to="/driver/post"
          variant="accent"
          className="mt-5 min-h-14 w-full text-base sm:w-auto sm:px-10 lg:mt-3"
        >
          <Plus className="size-5" aria-hidden />
          Post a Ride
        </ButtonLink>
      </div>
    </div>
  )
}

function Overview({ rides, requests }: { rides: DriverRide[]; requests: BookingRequest[] }) {
  const scheduled = rides.filter(({ status }) => status === 'scheduled')
  const todaysRides = rides
    .filter(({ date, status }) => date === today() && status !== 'cancelled')
    .sort((a, b) => departsAt(a) - departsAt(b))
  const active = rides.find(({ status }) => status === 'active')
  const pending = requests
    .filter(({ status }) => status === 'pending')
    .sort((a, b) => departsAt(a.ride) - departsAt(b.ride))

  return (
    <div className="space-y-6 lg:space-y-8">
      {active && <ActiveRide ride={active} />}

      <dl className="grid grid-cols-2 overflow-hidden rounded-card bg-white shadow-card sm:grid-cols-3">
        <Stat to="/driver/earnings" label={`Estimated earnings, last ${EARNINGS_DAYS} days`} wide>
          {formatRupees(sumEarnings(getRecentCompleted(rides, EARNINGS_DAYS)))}
        </Stat>
        <Stat to="/driver/bookings" label="Pending requests">
          {pending.length}
        </Stat>
        <Stat to="/driver/rides" label="Today’s rides">
          {todaysRides.length}
        </Stat>
        <Stat to="/driver/rides" label="Available seats">
          {scheduled.reduce((total, { availableSeats }) => total + availableSeats, 0)}
        </Stat>
        <Stat to="/driver/rides" label="Published rides">
          {rides.length}
        </Stat>
        <Stat to="/driver/rides?tab=completed" label="Completed rides">
          {rides.filter(({ status }) => status === 'completed').length}
        </Stat>
      </dl>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-x-10">
        <Section
          title="Booking requests"
          description={pending.length > 0 ? `${pending.length} waiting for you` : undefined}
          action={
            <Link
              to="/driver/bookings"
              className="-my-2 -mr-2 flex min-h-11 shrink-0 items-center px-2 text-sm font-bold text-primary-dark hover:underline"
            >
              See all
            </Link>
          }
        >
          {pending.length === 0 ? (
            <StateMessage
              icon={Inbox}
              title="No requests waiting"
              body="New booking requests will appear here."
            />
          ) : (
            <div className="space-y-3">
              {pending.slice(0, REQUESTS_SHOWN).map((request) => (
                <RequestCard key={request.id} request={request} />
              ))}
            </div>
          )}
        </Section>

        <Section title="Today’s rides">
          {todaysRides.length === 0 ? (
            <StateMessage
              icon={CalendarClock}
              title="Nothing planned today"
              body="Post a ride to start filling your seats."
            />
          ) : (
            <div className="space-y-3">
              {todaysRides.map((ride) => (
                <DriverRideCard key={ride.id} ride={ride} />
              ))}
            </div>
          )}
        </Section>
      </div>

      <Section title="Other SeatGo services">
        <div className="grid gap-3 sm:grid-cols-3">
          <Link
            to="/driver/goods"
            className="flex min-h-14 items-center gap-3 rounded-card bg-white p-4 font-bold shadow-card transition hover:shadow-raised"
          >
            <Truck className="size-5 shrink-0 text-primary" aria-hidden />
            <span className="flex-1">Goods Transport</span>
            <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
          </Link>
          <Link
            to="/assistance/provider"
            className="flex min-h-14 items-center gap-3 rounded-card bg-white p-4 font-bold shadow-card transition hover:shadow-raised"
          >
            <Wrench className="size-5 shrink-0 text-primary" aria-hidden />
            <span className="flex-1">Vehicle Assistance</span>
            <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
          </Link>
          <Link
            to="/rental/operator"
            className="flex min-h-14 items-center gap-3 rounded-card bg-white p-4 font-bold shadow-card transition hover:shadow-raised"
          >
            <KeyRound className="size-5 shrink-0 text-primary" aria-hidden />
            <span className="flex-1">Vehicle Rental</span>
            <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
          </Link>
        </div>
      </Section>
    </div>
  )
}

function ActiveRide({ ride }: { ride: DriverRide }) {
  return (
    <Link
      to={`/driver/rides/${ride.id}`}
      className="flex min-h-20 items-center gap-4 rounded-card bg-accent-soft p-4 text-accent-ink shadow-card transition hover:shadow-raised"
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-ink">
        <Navigation className="size-6" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold">On the road to {getPlace(ride.to).name}</span>
        <span className="block text-sm">{pluralize(ride.bookedSeats, 'passenger')} on board</span>
      </span>
      <ChevronRight className="size-5 shrink-0" aria-hidden />
    </Link>
  )
}

interface StatProps {
  to: string
  label: string
  /** Fills a whole row on phones. */
  wide?: boolean
  children: ReactNode
}

function Stat({ to, label, wide = false, children }: StatProps) {
  return (
    <div
      className={`relative -mr-px -mb-px flex flex-col-reverse max-sm:last:col-span-2 justify-end border-r border-b border-line p-4 transition-colors hover:bg-mint sm:p-5 ${wide ? 'max-sm:col-span-2' : ''}`}
    >
      <dt className="text-sm text-muted">
        <Link to={to} className="after:absolute after:inset-0">
          {label}
        </Link>
      </dt>
      <dd className={`font-extrabold tracking-tight ${wide ? 'text-[32px] leading-10 text-primary-dark' : 'text-2xl sm:text-[32px] sm:leading-10'}`}>
        {children}
      </dd>
    </div>
  )
}
