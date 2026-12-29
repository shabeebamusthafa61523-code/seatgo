import { useRef, useState, type FormEvent } from 'react'
import { CarFront, ImagePlus, X } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmSheet } from '@/components/ui/ConfirmSheet'
import { PageHeader } from '@/components/ui/PageHeader'
import { SelectField } from '@/components/ui/SelectField'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { Stepper } from '@/components/ui/Stepper'
import { TextField } from '@/components/ui/TextField'
import { useDeleteVehicle, useSaveVehicle, useVehicles } from '@/hooks/useDriver'
import { PageContainer } from '@/layouts/PageContainer'
import { VEHICLE_SEATS, formatRegistration } from '@/lib/driverRide'
import { getFieldErrors, getFormError } from '@/lib/formErrors'
import { uploadFile } from '@/services/upload.service'
import { useRideDraftStore } from '@/stores/rideDraft.store'
import { useUiStore } from '@/stores/ui.store'
import type { DriverVehicle, VehicleType } from '@/types/driver'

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
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [registrationError, setRegistrationError] = useState<string>()

  async function onAddPhoto(file: File | undefined) {
    if (!file || photos.length >= 3) return
    setIsUploadingPhoto(true)
    try {
      const uploaded = await uploadFile(file, 'vehicle_photo', vehicle?.id)
      if (!uploaded.secureUrl) throw new Error('Could not save vehicle photo.')
      setPhotos((current) => [...current, uploaded.secureUrl!].slice(0, 3))
      showToast('Photo uploaded')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not upload photo')
    } finally {
      setIsUploadingPhoto(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }
  const { mutate, isPending, error } = useSaveVehicle()
  const fields = getFieldErrors(error)
  const formError = getFormError(error)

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
      <Card
        title="Vehicle details"
        action={
          vehicle && (
            <Badge tone={vehicle.isApproved ? 'green' : 'amber'}>
              {vehicle.isApproved ? 'Approved' : 'Not approved'}
            </Badge>
          )
        }
      >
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
            error={fields.model}
          />
          <TextField
            label="Registration number"
            name="registration"
            defaultValue={vehicle?.registration}
            error={registrationError ?? fields.registration}
            hint={
              vehicle?.isApproved
                ? 'A new number has to be approved before you can use the vehicle'
                : 'For example, KL 53 M 4182'
            }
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
            error={fields.colour}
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
          {photos.length < 3 && (
            <button
              type="button"
              disabled={isUploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
              className="flex aspect-4/3 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line bg-surface text-xs font-semibold text-muted hover:text-ink disabled:opacity-60"
            >
              <ImagePlus className="size-5" aria-hidden />
              {isUploadingPhoto ? 'Uploading…' : 'Add photo'}
            </button>
          )}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => void onAddPhoto(event.target.files?.[0])}
        />
        <p className="mt-2 text-xs text-muted">JPEG, PNG or WebP, up to 5 MB each (max 3 photos).</p>
      </Card>

      {(formError ?? fields.capacity) && (
        <p role="alert" className="rounded-card bg-danger-soft p-4 text-sm font-semibold text-danger">
          {formError ?? fields.capacity}
        </p>
      )}
      <Button type="submit" loading={isPending} className="min-h-14 w-full text-base">
        {vehicle ? 'Save changes' : 'Add vehicle'}
      </Button>
      {vehicle && <DeleteVehicle vehicle={vehicle} />}
    </form>
  )
}

function DeleteVehicle({ vehicle }: { vehicle: DriverVehicle }) {
  const navigate = useNavigate()
  const showToast = useUiStore((store) => store.showToast)
  const [isOpen, setIsOpen] = useState(false)
  const { mutateAsync, isPending, error, reset } = useDeleteVehicle()

  function ask() {
    reset()
    setIsOpen(true)
  }

  async function confirm() {
    try {
      // Awaited because this form leaves the page as soon as the vehicle is gone.
      await mutateAsync(vehicle.id)
      showToast('Vehicle deleted')
      await navigate('/driver/profile', { replace: true })
    } catch {
      // The error is shown in the sheet.
    }
  }

  return (
    <>
      <Button variant="danger" className="w-full" onClick={ask}>
        Delete vehicle
      </Button>
      <ConfirmSheet
        open={isOpen}
        title="Delete this vehicle?"
        body={`${vehicle.model}, ${vehicle.registration}, will be removed from your account. Your past rides keep their details.`}
        confirmLabel="Delete vehicle"
        dismissLabel="Keep it"
        loading={isPending}
        error={error}
        onConfirm={confirm}
        onClose={() => setIsOpen(false)}
      />
    </>
  )
}
