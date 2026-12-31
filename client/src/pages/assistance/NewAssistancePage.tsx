import { useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import type { z } from 'zod'
import { VehicleChooser } from '@/components/assistance/VehicleChooser'
import { EmergencyNotice } from '@/components/service/EmergencyNotice'
import { LocationPicker, type PickedLocation } from '@/components/service/LocationPicker'
import { Notice } from '@/components/service/Notice'
import { PhotoUploader } from '@/components/service/PhotoUploader'
import { PriceBreakdown } from '@/components/service/PriceBreakdown'
import { QueryStates } from '@/components/service/QueryStates'
import { SchemaForm } from '@/components/service/SchemaForm'
import { StepHeader } from '@/components/service/StepHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { PageHeader } from '@/components/ui/PageHeader'
import { usePhotos } from '@/hooks/usePhotos'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { useSteps } from '@/hooks/useSteps'
import { PageContainer } from '@/layouts/PageContainer'
import { isHeld, toNear } from '@/lib/assistance'
import { contactSchema, problemSchema } from '@/lib/assistanceSchemas'
import { isTemporary } from '@/lib/apiError'
import { customerApi } from '@/services/assistance.api'
import { useAuthStore } from '@/stores/auth.store'
import type { AssistanceEstimateInput, AssistancePlaceInput, CustomerVehicle } from '@/types/assistance'

const STEPS = ['Kind of help', 'Vehicle', 'Place', 'Photos', 'Problem', 'Contact', 'Check and send']

const toPlace = ({ landmark, pin, accuracyM }: PickedLocation): AssistancePlaceInput => ({
  landmark: landmark.trim(),
  ...(pin && { pin }),
  ...(pin && accuracyM !== undefined && { accuracyM }),
})
/** A pin without words is hard to find, and words alone have to be enough without GPS. */
const getPlaceError = ({ landmark, pin }: PickedLocation) =>
  landmark.trim().length >= (pin ? 3 : 8)
    ? undefined
    : pin
      ? 'Add a landmark, so that the provider finds you'
      : 'Place a pin, or describe the place in at least 8 characters'

export function NewAssistancePage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { state } = useLocation() as { state: { location?: PickedLocation } | null }
  const user = useAuthStore((store) => store.user)
  const services = useServiceQuery(customerApi.services, undefined, toNear(state?.location?.pin))
  const create = useServiceAction(customerApi.create)

  const [serviceKey, setServiceKey] = useState(params.get('service') ?? undefined)
  const [vehicle, setVehicle] = useState<CustomerVehicle>()
  const [location, setLocation] = useState<PickedLocation>(state?.location ?? { landmark: '' })
  const [destination, setDestination] = useState<PickedLocation>({ landmark: '' })
  const [isPlaceChecked, setIsPlaceChecked] = useState(false)
  const photos = usePhotos()
  const [problem, setProblem] = useState<z.output<typeof problemSchema>>()
  const [contact, setContact] = useState<z.output<typeof contactSchema>>()

  const service = services.data?.find((item) => item.key === serviceKey && !isHeld(item))
  const needsDestination = service?.needsDestination ?? false
  const placeError = getPlaceError(location)
  const destinationError = needsDestination ? getPlaceError(destination) : undefined
  const fitsVehicle = Boolean(service && vehicle && service.vehicleKinds.includes(vehicle.kind))
  const done = [Boolean(service), fitsVehicle, !placeError && !destinationError, true, Boolean(problem), Boolean(contact)]
  const firstMissing = done.indexOf(false)
  const { step, goTo } = useSteps(STEPS.length, firstMissing < 0 ? STEPS.length : firstMissing)
  const next = () => goTo(step + 1)

  const place = {
    service: serviceKey ?? '',
    vehicleId: vehicle?.id ?? '',
    location: toPlace(location),
    ...(needsDestination && { destination: toPlace(destination) }),
  }

  return (
    <PageContainer>
      <PageHeader title="Get help" backTo="/assistance" />
      <EmergencyNotice />
      <StepHeader steps={STEPS} current={step} />
      <Card title={STEPS[step]}>
        {step === 0 && (
          <QueryStates query={services}>
            {(all) => (
              <div className="space-y-4">
                <fieldset className="space-y-2">
                  <legend className="sr-only">Kind of help</legend>
                  {all.filter((item) => !isHeld(item)).map(({ key, name, description, availability }) => (
                    <label
                      key={key}
                      className="flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 py-2 has-checked:border-primary has-checked:bg-mint has-disabled:cursor-default has-disabled:opacity-60"
                    >
                      <input
                        type="radio"
                        name="service"
                        disabled={availability === 'unavailable'}
                        checked={serviceKey === key}
                        onChange={() => setServiceKey(key)}
                        className="size-5 accent-primary"
                      />
                      <span>
                        <span className="block font-bold">{name}</span>
                        <span className="block text-sm text-muted">
                          {availability === 'unavailable' ? 'Not available right now' : description}
                        </span>
                      </span>
                    </label>
                  ))}
                </fieldset>
                <Button className="w-full" disabled={!service} onClick={next}>
                  Continue
                </Button>
              </div>
            )}
          </QueryStates>
        )}
        {step === 1 && (
          <div className="space-y-4">
            <VehicleChooser value={vehicle?.id} onChange={setVehicle} />
            <FieldMessage
              error={vehicle && !fitsVehicle ? `${service?.name} is not offered for this kind of vehicle.` : undefined}
            />
            <Button className="w-full" disabled={!fitsVehicle} onClick={next}>
              Continue
            </Button>
          </div>
        )}
        {step === 2 && (
          <div className="space-y-6">
            <LocationPicker
              label="Where is the vehicle?"
              value={location}
              error={isPlaceChecked ? placeError : undefined}
              onChange={setLocation}
            />
            {needsDestination && (
              <div className="border-t border-line pt-5">
                <h3 className="mb-3 font-bold">Take it to</h3>
                <LocationPicker
                  label="Where should it go?"
                  hint="A workshop or an address"
                  canLocate={false}
                  value={destination}
                  error={isPlaceChecked ? destinationError : undefined}
                  onChange={setDestination}
                />
              </div>
            )}
            <Button
              className="w-full"
              onClick={() => {
                setIsPlaceChecked(true)
                if (!placeError && !destinationError) next()
              }}
            >
              This is the right place
            </Button>
          </div>
        )}
        {/* Kept in place while hidden, so that the previews are not lost. */}
        <div hidden={step !== 3} className="space-y-4">
          <PhotoUploader label="Photos of the problem (optional)" purpose="assistance_photo" max={4} {...photos.props} />
          <p className="text-sm text-muted">Take photos only when it is safe. Stay away from traffic.</p>
          <Button className="w-full" disabled={photos.isBusy} onClick={next}>
            {photos.ids.length > 0 ? 'Continue' : 'Continue without photos'}
          </Button>
        </div>
        {step === 4 && (
          <SchemaForm
            fields={[
              { name: 'description', label: 'What is wrong?', type: 'textarea', placeholder: 'For example, front left tyre is flat and I have no spare', maxLength: 500 },
              { name: 'isSafe', label: 'Are you in a safe place?', type: 'select', options: [
                { value: 'yes', label: 'Yes, away from traffic' },
                { value: 'no', label: 'No, or I am not sure' },
              ] },
            ]}
            schema={problemSchema}
            defaults={problem}
            submitLabel="Continue"
            onSubmit={(values) => {
              setProblem(values)
              next()
            }}
          />
        )}
        {step === 5 && (
          <SchemaForm
            fields={[
              { name: 'name', label: 'Who is with the vehicle?', maxLength: 80 },
              { name: 'phone', label: 'Mobile number', type: 'tel', hint: 'Only the provider who takes the job sees it' },
              { name: 'alternatePhone', label: 'Another number (optional)', type: 'tel' },
            ]}
            schema={contactSchema}
            defaults={contact ?? { name: user?.name, phone: user?.phone }}
            submitLabel="Continue"
            onSubmit={(values) => {
              setContact(values)
              next()
            }}
          />
        )}
        {step === 6 && service && vehicle && problem && contact && (
          <Review
            place={place}
            details={[
              ['Kind of help', service.name],
              ['Vehicle', `${vehicle.model}, ${vehicle.registration}`],
              ['Place', location.landmark || 'Pin on the map'],
              ...(needsDestination ? [['Take it to', destination.landmark] as [string, string]] : []),
              ['Problem', problem.description],
              ['Photos', String(photos.ids.length)],
              ['Contact', `${contact.name}, ${contact.phone}`],
            ]}
            isUnsafe={problem.isSafe === 'no'}
            onSend={async () => {
              const { id } = await create(undefined, {
                ...place,
                isSafe: problem.isSafe === 'yes',
                description: problem.description,
                photoIds: photos.ids,
                contact,
              })
              void navigate(`/assistance/requests/${id}`, { replace: true })
            }}
          />
        )}
      </Card>
    </PageContainer>
  )
}

interface ReviewProps {
  place: AssistanceEstimateInput
  details: [string, string][]
  isUnsafe: boolean
  onSend: () => Promise<void>
}

function Review({ place, details, isUnsafe, onSend }: ReviewProps) {
  const estimate = useServiceQuery(customerApi.estimate, undefined, place)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string>()

  async function send() {
    setIsSending(true)
    setError(undefined)
    try {
      await onSend()
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Something went wrong'
      // Without an answer nobody knows whether the request arrived.
      setError(isTemporary(cause) ? `${message} Look at your requests before you send it again.` : message)
      setIsSending(false)
    }
  }

  return (
    <div className="space-y-5">
      {isUnsafe && (
        <Notice tone="danger">
          Get everyone away from traffic first. Call 112 if you are in danger.
        </Notice>
      )}
      <DetailList items={details} />
      <section className="border-t border-line pt-4">
        <h3 className="mb-2 font-bold">Price</h3>
        <QueryStates query={estimate}>
          {({ price, notes }) => (
            <>
              {price ? (
                <PriceBreakdown price={price} />
              ) : (
                <p className="text-[15px]">
                  There is no set price. The provider sends a quote, and you decide before any work starts.
                </p>
              )}
              {notes.map((note) => (
                <p key={note} className="mt-1 text-sm text-muted">
                  {note}
                </p>
              ))}
            </>
          )}
        </QueryStates>
      </section>
      <p className="text-sm text-muted">
        You approve every extra charge yourself. SeatGo does not replace the police, ambulance or fire service.
      </p>
      <FieldMessage error={error} />
      <Button className="w-full" loading={isSending} onClick={() => void send()}>
        Ask for help
      </Button>
    </div>
  )
}
