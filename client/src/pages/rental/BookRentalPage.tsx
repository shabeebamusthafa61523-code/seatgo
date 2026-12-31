import { useState } from 'react'
import { UserRound } from 'lucide-react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import type { z } from 'zod'
import { RenterVerificationForm } from '@/components/rental/RenterVerificationForm'
import { LocationPicker, type PickedLocation } from '@/components/service/LocationPicker'
import { Notice } from '@/components/service/Notice'
import { PriceBreakdown } from '@/components/service/PriceBreakdown'
import { QueryStates } from '@/components/service/QueryStates'
import { SchemaForm } from '@/components/service/SchemaForm'
import { StepHeader } from '@/components/service/StepHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { PageHeader } from '@/components/ui/PageHeader'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { useSteps } from '@/hooks/useSteps'
import { PageContainer } from '@/layouts/PageContainer'
import { formatRupees } from '@/lib/format'
import { canBeHired, formatTrip } from '@/lib/rental'
import { CUSTOMER_FIELDS, customerSchema, PERIOD_FIELDS, tripPeriodSchema, tripSchema } from '@/lib/rentalSchemas'
import { readSearch } from '@/lib/rentalSearch'
import { renterApi } from '@/services/rental.api'
import { useAuthStore } from '@/stores/auth.store'
import type { RentalPlace, RentalQuote, RentalQuoteInput, RentalVehicleDetails } from '@/types/rental'

const STEPS = ['Dates', 'Chauffeur', 'Trip', 'Your details', 'Documents', 'Terms', 'Price']

const toPlace = ({ landmark, pin }: PickedLocation): RentalPlace => ({ landmark: landmark.trim(), ...(pin && { pin }) })
const isPlace = ({ landmark }: PickedLocation) => landmark.trim().length >= 5

export function BookRentalPage() {
  const { vehicleId = '' } = useParams()
  const query = useServiceQuery(renterApi.vehicle, { id: vehicleId }, {})
  return (
    <PageContainer>
      <PageHeader title="Book a vehicle" description={query.data?.name} backTo={`/rental/vehicles/${vehicleId}`} />
      <QueryStates query={query}>
        {(vehicle) =>
          canBeHired(vehicle) ? (
            <BookingSteps vehicle={vehicle} />
          ) : (
            <Notice tone="warning">This vehicle has no chauffeur, so it cannot be booked.</Notice>
          )
        }
      </QueryStates>
    </PageContainer>
  )
}

function BookingSteps({ vehicle }: { vehicle: RentalVehicleDetails }) {
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const [params] = useSearchParams()
  const [search] = useState(() => readSearch(params))
  const verification = useServiceQuery(renterApi.verification)
  const book = useServiceAction(renterApi.book)
  // One per attempt, so that a lost answer never leads to two bookings.
  const [requestId] = useState(() => crypto.randomUUID())

  const [period, setPeriod] = useState<z.output<typeof tripPeriodSchema>>()
  const [hasChauffeur, setHasChauffeur] = useState(false)
  const [pickup, setPickup] = useState<PickedLocation>({ landmark: search.pickup ?? '' })
  const [destination, setDestination] = useState<PickedLocation>({ landmark: search.destination ?? '' })
  const [placeError, setPlaceError] = useState<string>()
  const [trip, setTrip] = useState<z.output<typeof tripSchema>>()
  const [customer, setCustomer] = useState<z.output<typeof customerSchema>>()
  const [hasAgreed, setHasAgreed] = useState(false)

  // Checking may take a day. The booking can wait for it, but not for missing papers.
  const isVerified = verification.data !== undefined && ['pending', 'verified'].includes(verification.data.status)
  const done = [Boolean(period), hasChauffeur, Boolean(trip) && isPlace(pickup), Boolean(customer), isVerified, hasAgreed]
  const firstMissing = done.indexOf(false)
  const { step, goTo } = useSteps(STEPS.length, firstMissing < 0 ? STEPS.length : firstMissing)
  const next = () => goTo(step + 1)

  return (
    <>
      <StepHeader steps={STEPS} current={step} />
      {step === 4 ? (
        <QueryStates query={verification}>
          {(data) => (
            <div className="space-y-4">
              <RenterVerificationForm verification={data} />
              <Button className="w-full" disabled={!isVerified} onClick={next}>
                Continue
              </Button>
            </div>
          )}
        </QueryStates>
      ) : (
        <Card title={STEPS[step]}>
          {step === 0 && (
            <SchemaForm
              fields={PERIOD_FIELDS}
              schema={tripPeriodSchema}
              defaults={period ?? search}
              submitLabel="Continue"
              onSubmit={(values) => {
                setPeriod(values)
                next()
              }}
            />
          )}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl bg-mint p-4">
                <UserRound className="size-6 shrink-0 text-primary" aria-hidden />
                <div>
                  <h3 className="font-bold">With a chauffeur</h3>
                  <p className="text-[15px]">{vehicle.chauffeur ?? 'A chauffeur of the operator drives you.'}</p>
                </div>
              </div>
              <p className="text-sm text-muted">Self-drive is not offered. You do not drive the vehicle yourself.</p>
              <Button
                className="w-full"
                onClick={() => {
                  setHasChauffeur(true)
                  next()
                }}
              >
                Continue with a chauffeur
              </Button>
            </div>
          )}
          {step === 2 && (
            <SchemaForm
              fields={[
                { name: 'passengers', label: 'Passengers', type: 'number', min: 1, max: vehicle.seats },
                { name: 'notes', label: 'Notes for the operator (optional)', type: 'textarea', maxLength: 500 },
              ]}
              schema={tripSchema.refine(({ passengers }) => passengers <= vehicle.seats, {
                path: ['passengers'],
                message: `This vehicle has ${vehicle.seats} seats`,
              })}
              defaults={trip ?? search}
              submitLabel="Continue"
              onSubmit={(values) => {
                if (!isPlace(pickup)) {
                  setPlaceError('Describe where the chauffeur should come, in at least 5 characters')
                  return
                }
                setPlaceError(undefined)
                setTrip(values)
                next()
              }}
            >
              <LocationPicker label="Pickup place" hint="House, street or landmark" value={pickup} error={placeError} onChange={setPickup} />
              <LocationPicker
                label="Destination (optional)"
                hint="Where you are going"
                canLocate={false}
                value={destination}
                onChange={setDestination}
              />
            </SchemaForm>
          )}
          {step === 3 && (
            <SchemaForm
              fields={CUSTOMER_FIELDS}
              schema={customerSchema}
              defaults={customer ?? { name: user?.name, phone: user?.phone }}
              submitLabel="Continue"
              onSubmit={(values) => {
                setCustomer(values)
                next()
              }}
            />
          )}
          {step === 5 && (
            <div className="space-y-4">
              <ul className="list-disc space-y-1.5 pl-5 text-[15px]">
                {[
                  `${vehicle.terms.includedKm} km and ${vehicle.terms.includedHours} hours are included`,
                  `Each further km costs ${formatRupees(vehicle.terms.extraKm)}, each further hour ${formatRupees(vehicle.terms.extraHour)}`,
                  `Fuel: ${vehicle.terms.fuelPolicy}`,
                  `Tolls: ${vehicle.terms.tollPolicy}`,
                  ...vehicle.terms.cancellation,
                  ...vehicle.terms.rules,
                ].map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 font-semibold">
                <input
                  type="checkbox"
                  checked={hasAgreed}
                  onChange={(event) => setHasAgreed(event.target.checked)}
                  className="size-5 accent-primary"
                />
                I have read these terms and agree
              </label>
              <Button className="w-full" disabled={!hasAgreed} onClick={next}>
                Continue
              </Button>
            </div>
          )}
          {step === 6 && period && trip && customer && (
            <Confirm
              input={{
                vehicleId: vehicle.id,
                ...period,
                pickup: toPlace(pickup),
                ...(isPlace(destination) && { destination: toPlace(destination) }),
              }}
              details={[
                ['Vehicle', vehicle.name],
                ['When', formatTrip(period.startsAt, period.endsAt)],
                ['Pickup', pickup.landmark],
                ['Passengers', String(trip.passengers)],
                ['Name', customer.name],
              ]}
              onBook={async (quote, input) => {
                const booking = await book(undefined, {
                  ...input,
                  ...trip,
                  requestId,
                  quoteId: quote.id,
                  service: 'chauffeur',
                  customer,
                  termsVersion: vehicle.terms.version,
                })
                void navigate(`/rental/bookings/${booking.id}${booking.due ? '/pay' : ''}`, { replace: true })
              }}
            />
          )}
        </Card>
      )}
    </>
  )
}

interface ConfirmProps {
  input: RentalQuoteInput
  details: [string, string][]
  onBook: (quote: RentalQuote, input: RentalQuoteInput) => Promise<void>
}

function Confirm({ input, details, onBook }: ConfirmProps) {
  const query = useServiceQuery(renterApi.quote, undefined, input)
  const [isBooking, setIsBooking] = useState(false)
  const [error, setError] = useState<string>()

  async function send(quote: RentalQuote) {
    setIsBooking(true)
    setError(undefined)
    try {
      await onBook(quote, input)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong')
      setIsBooking(false)
      void query.refetch()
    }
  }

  return (
    <div className="space-y-5">
      <DetailList items={details} />
      <QueryStates query={query}>
        {(quote) => (
          <>
            <section className="border-t border-line pt-4">
              <h3 className="mb-2 font-bold">Price</h3>
              <PriceBreakdown price={quote.price} />
              <p className="mt-3 flex justify-between gap-4">
                <span>Deposit, given back after the trip</span>
                <strong>{formatRupees(quote.deposit)}</strong>
              </p>
              {quote.notes.map((note) => (
                <p key={note} className="mt-1 text-sm text-muted">
                  {note}
                </p>
              ))}
            </section>
            {!quote.isAvailable && (
              <Notice tone="warning">Someone else has booked this vehicle for these dates. Choose other dates.</Notice>
            )}
            <FieldMessage error={error} />
            <Button className="w-full" disabled={!quote.isAvailable} loading={isBooking} onClick={() => void send(quote)}>
              Book and go to payment
            </Button>
          </>
        )}
      </QueryStates>
    </div>
  )
}
