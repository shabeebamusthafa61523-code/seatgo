import { useState, type FormEvent } from 'react'
import { CarFront, ImagePlus, X } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { PhotoButton } from '@/components/driver/PhotoButton'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { PageHeader } from '@/components/ui/PageHeader'
import { SelectField } from '@/components/ui/SelectField'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { Stepper } from '@/components/ui/Stepper'
import { TextField } from '@/components/ui/TextField'
import { useSaveVehicle, useVehicles } from '@/hooks/useDriver'
import { PageContainer } from '@/layouts/PageContainer'
import { VEHICLE_SEATS, formatRegistration } from '@/lib/driverRide'
import { useRideDraftStore } from '@/stores/rideDraft.store'
import { useUiStore } from '@/stores/ui.store'
import type { DriverVehicle, VehicleType } from '@/types/driver'

const MAX_PHOTOS = 3
const POST_RIDE_PATH = '/driver/post'
const TYPE_OPTIONS = Object.keys(VEHICLE_SEATS).map((value) => ({ value, label: value }))

/** Adds a vehicle, or edits one when the URL has its ID. */
export function VehiclePage() {
  const { vehicleId } = useParams()
  const { data, error, refetch } = useVehicles()
  const vehicle = data?.find(({ id }) => id === vehicleId)

  return (
    <PageContainer>
      <PageHeader title={vehicleId ? 'Edit vehicle' : 'Add a vehicle'} backTo="/driver/profile" />
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data ? (
        <SkeletonList count={2} itemClassName="h-64" />
      ) : vehicleId && !vehicle ? (
        <StateMessage icon={CarFront} title="Vehicle not found" body="It may have been removed.">
          <ButtonLink to="/driver/profile">Back to profile</ButtonLink>
        </StateMessage>
      ) : (
        <VehicleForm vehicle={vehicle} />
      )}
    </PageContainer>
  )
}

function VehicleForm({ vehicle }: { vehicle?: DriverVehicle }) {
  const navigate = useNavigate()
  const { state } = useLocation() as { state: { returnTo?: string } | null }
  const updateDraft = useRideDraftStore((store) => store.updateDraft)
  const showToast = useUiStore((store) => store.showToast)
  const [type, setType] = useState<VehicleType>(vehicle?.type ?? 'Sedan')
  const [capacity, setCapacity] = useState(vehicle?.capacity ?? VEHICLE_SEATS.Sedan.usual)
  const [photos, setPhotos] = useState(vehicle?.photos ?? [])
  const [photoError, setPhotoError] = useState<string>()
  const [registrationError, setRegistrationError] = useState<string>()
  const { mutate, isPending, error } = useSaveVehicle()

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const registration = formatRegistration(String(form.get('registration')))
    if (!registration) {
      setRegistrationError('Enter a number like KL 53 M 4182')
      return
    }
    setRegistrationError(undefined)

    mutate(
      {
        id: vehicle?.id,
        type,
        registration,
        capacity,
        photos,
        model: String(form.get('model')).trim(),
        colour: String(form.get('colour')).trim(),
      },
      {
        onSuccess: ({ id }) => {
          showToast(vehicle ? 'Vehicle updated' : 'Vehicle added')
          const returnsToRide = state?.returnTo === POST_RIDE_PATH
          if (returnsToRide) updateDraft({ vehicleId: id, totalSeats: null, offeredSeats: null })
          void navigate(returnsToRide ? POST_RIDE_PATH : '/driver/profile', { replace: true })
        },
      },
    )
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <Card title="Vehicle details">
        <div className="space-y-4">
          <SelectField
            label="Vehicle type"
            options={TYPE_OPTIONS}
            value={type}
            onChange={(event) => {
              const next = event.target.value as VehicleType
              setType(next)
              setCapacity(VEHICLE_SEATS[next].usual)
            }}
          />
          <TextField
            label="Vehicle model"
            name="model"
            defaultValue={vehicle?.model}
            placeholder="For example, Maruti Suzuki Ertiga"
            required
            pattern=".*\S.*"
            maxLength={40}
          />
          <TextField
            label="Registration number"
            name="registration"
            defaultValue={vehicle?.registration}
            error={registrationError}
            hint="For example, KL 53 M 4182"
            required
            autoCapitalize="characters"
          />
          <TextField
            label="Colour"
            name="colour"
            defaultValue={vehicle?.colour}
            required
            pattern=".*\S.*"
            maxLength={20}
          />
          <div className="flex items-center justify-between gap-3">
            <p>
              <span className="block font-semibold">Passenger capacity</span>
              <span className="block text-sm text-muted">Not counting your seat</span>
            </p>
            <Stepper
              label="Passenger capacity"
              value={capacity}
              max={VEHICLE_SEATS[type].max}
              onChange={setCapacity}
            />
          </div>
        </div>
      </Card>

      <Card title="Photos">
        <div className="grid grid-cols-3 gap-3">
          {photos.map((photo, index) => (
            <div key={photo} className="relative aspect-4/3">
              <img
                src={photo}
                alt={`Vehicle photo ${index + 1}`}
                className="size-full rounded-xl object-cover"
              />
              <button
                type="button"
                aria-label={`Remove photo ${index + 1}`}
                onClick={() => setPhotos(photos.filter((item) => item !== photo))}
                className="absolute top-0 right-0 grid size-11 place-items-center"
              >
                <span className="grid size-7 place-items-center rounded-full bg-ink text-white">
                  <X className="size-4" />
                </span>
              </button>
            </div>
          ))}
          {photos.length < MAX_PHOTOS && (
            <PhotoButton
              className="grid aspect-4/3 place-items-center content-center gap-1 rounded-xl border border-dashed border-[#a9b8b0] text-sm font-semibold text-primary-dark transition hover:bg-mint"
              onError={setPhotoError}
              onPhoto={(photo) => {
                setPhotoError(undefined)
                setPhotos((current) => (current.includes(photo) ? current : [...current, photo]))
              }}
            >
              <ImagePlus className="size-6" aria-hidden />
              Add photo
            </PhotoButton>
          )}
        </div>
        <FieldMessage
          error={photoError}
          hint={`Up to ${MAX_PHOTOS} photos. They are kept in this browser only.`}
        />
      </Card>

      {error && (
        <p role="alert" className="rounded-card bg-danger-soft p-4 text-sm font-semibold text-danger">
          {error.message}
        </p>
      )}
      <Button type="submit" loading={isPending} className="min-h-14 w-full text-base">
        {vehicle ? 'Save changes' : 'Add vehicle'}
      </Button>
    </form>
  )
}
