import { useRef, useState, type FormEvent } from 'react'
import { ImagePlus, Truck, X } from 'lucide-react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { DocumentRow } from '@/components/goods/DocumentRow'
import { VehicleStatusBadge } from '@/components/goods/VehicleStatusBadge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmSheet } from '@/components/ui/ConfirmSheet'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { PageHeader } from '@/components/ui/PageHeader'
import { SelectField } from '@/components/ui/SelectField'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { TextField } from '@/components/ui/TextField'
import {
  useDeleteGoodsVehicle,
  useGoodsCategories,
  useGoodsDocuments,
  useGoodsProvider,
  useGoodsVehicles,
  useSaveGoodsVehicle,
  useUploadGoodsDocument,
} from '@/hooks/useGoods'
import { PageContainer } from '@/layouts/PageContainer'
import { formatRegistration } from '@/lib/driverRide'
import { getFieldErrors, getFormError } from '@/lib/formErrors'
import { findVehicleDocument, formatLoad, isInsuranceOver } from '@/lib/goods'
import { uploadFile } from '@/services/upload.service'
import { useUiStore } from '@/stores/ui.store'
import type { GoodsVehicle, GoodsVehicleCategory } from '@/types/goods'

const HOME = '/driver/goods'
const MAX_PHOTOS = 5

/** Adds a goods vehicle, or shows one with its papers when the URL has its ID. */
export function GoodsVehiclePage() {
  const { vehicleId } = useParams()
  const provider = useGoodsProvider()
  const vehicles = useGoodsVehicles(Boolean(provider.data))
  const categories = useGoodsCategories()
  const vehicle = vehicles.data?.find(({ id }) => id === vehicleId)
  const error = provider.error ?? vehicles.error ?? categories.error

  if (provider.data === null) return <Navigate to={HOME} replace />

  return (
    <PageContainer>
      <PageHeader title={vehicleId ? 'Goods vehicle' : 'Add a goods vehicle'} backTo={HOME} />
      {error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void provider.refetch()
            void vehicles.refetch()
            void categories.refetch()
          }}
        />
      ) : !vehicles.data || !categories.data ? (
        <SkeletonList count={2} itemClassName="h-64" />
      ) : vehicleId && !vehicle ? (
        <StateMessage icon={Truck} title="Vehicle not found" body="It may have been removed.">
          <ButtonLink to={HOME}>Back to goods transport</ButtonLink>
        </StateMessage>
      ) : !vehicle && categories.data.length === 0 ? (
        <StateMessage
          icon={Truck}
          title="Not open yet"
          body="SeatGo has not added any goods vehicle types. Please try again later."
        />
      ) : (
        <div className="space-y-4">
          {vehicle && <Review vehicle={vehicle} />}
          {vehicle && <Papers vehicle={vehicle} />}
          <VehicleForm key={vehicle?.id} vehicle={vehicle} categories={categories.data} />
          {vehicle && <DeleteVehicle vehicle={vehicle} />}
        </div>
      )}
    </PageContainer>
  )
}

function Review({ vehicle }: { vehicle: GoodsVehicle }) {
  return (
    <Card title={vehicle.registration} action={<VehicleStatusBadge vehicle={vehicle} />}>
      <p className="text-sm text-muted">
        {isInsuranceOver(vehicle)
          ? 'Upload the new insurance. You can use this vehicle again once SeatGo has checked it.'
          : vehicle.status === 'approved'
            ? 'You can take goods jobs with this vehicle.'
            : vehicle.status === 'rejected'
              ? 'Correct the details below and save. SeatGo will then check it again.'
              : 'SeatGo checks the vehicle once its registration and insurance are uploaded.'}
      </p>
      {vehicle.rejectionReason && (
        <p className="mt-3 rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger">
          {vehicle.rejectionReason}
        </p>
      )}
    </Card>
  )
}

function Papers({ vehicle }: { vehicle: GoodsVehicle }) {
  const { data, error, refetch } = useGoodsDocuments()
  const { mutateAsync } = useUploadGoodsDocument()

  if (error) return <ErrorState error={error} onRetry={refetch} />
  if (!data) return <SkeletonList count={1} itemClassName="h-64" />

  return (
    <Card title="Vehicle papers">
      <p className="mb-4 text-sm text-muted">
        JPEG, PNG, WebP or PDF, up to 10 MB. Only you and SeatGo can see them.
      </p>
      <ul className="divide-y divide-line">
        <DocumentRow
          label="Registration (RC)"
          document={findVehicleDocument(data, vehicle, 'vehicle_registration')}
          onUpload={(file) =>
            mutateAsync({ file, kind: 'vehicle_registration', vehicleId: vehicle.id })
          }
        />
        <DocumentRow
          label="Insurance"
          expiry="required"
          document={findVehicleDocument(data, vehicle, 'insurance')}
          onUpload={(file, expiresOn) =>
            mutateAsync({ file, kind: 'insurance', vehicleId: vehicle.id, expiresOn })
          }
        />
        <DocumentRow
          label="Goods permit"
          expiry="optional"
          isOptional
          document={findVehicleDocument(data, vehicle, 'permit')}
          onUpload={(file, expiresOn) =>
            mutateAsync({ file, kind: 'permit', vehicleId: vehicle.id, expiresOn })
          }
        />
      </ul>
    </Card>
  )
}

interface VehicleFormProps {
  vehicle?: GoodsVehicle
  categories: GoodsVehicleCategory[]
}

function VehicleForm({ vehicle, categories }: VehicleFormProps) {
  const navigate = useNavigate()
  const showToast = useUiStore((store) => store.showToast)
  const { mutate, isPending, error } = useSaveGoodsVehicle()
  const [categoryKey, setCategoryKey] = useState(vehicle?.category ?? categories[0]?.key ?? '')
  const [photos, setPhotos] = useState(vehicle?.photos ?? [])
  const [isUploading, setIsUploading] = useState(false)
  const [photoError, setPhotoError] = useState<string>()
  const [registrationError, setRegistrationError] = useState<string>()
  const fileRef = useRef<HTMLInputElement>(null)
  const fields = getFieldErrors(error)
  const category = categories.find(({ key }) => key === categoryKey)

  // Keeps the vehicle's own type in the list after an admin has turned it off.
  const options = categories.map(({ key, name }) => ({ value: key, label: name }))
  if (vehicle && !categories.some(({ key }) => key === vehicle.category)) {
    options.unshift({ value: vehicle.category, label: `${vehicle.category} (no longer offered)` })
  }

  async function addPhoto(file: File | undefined) {
    if (!file) return
    setIsUploading(true)
    setPhotoError(undefined)
    try {
      const { id, secureUrl } = await uploadFile(file, 'vehicle_photo')
      setPhotos((current) => [...current, { id, url: secureUrl }])
    } catch (cause) {
      setPhotoError(cause instanceof Error ? cause.message : 'Could not upload this photo')
    } finally {
      setIsUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const registration = formatRegistration(String(form.get('registration')))
    setRegistrationError(registration ? undefined : 'Enter a number like KL 53 M 4182')
    if (!registration) return

    mutate(
      {
        id: vehicle?.id,
        category: categoryKey,
        model: String(form.get('model')).trim(),
        registration,
        maxLoadKg: Number(form.get('maxLoadKg')),
        photoIds: photos.map(({ id }) => id),
      },
      {
        onSuccess: ({ id }) => {
          showToast(vehicle ? 'Vehicle updated' : 'Vehicle added. Now upload its papers')
          // The papers belong to a saved vehicle, so they come next.
          if (!vehicle) void navigate(`${HOME}/vehicles/${id}`, { replace: true })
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
            options={options}
            value={categoryKey}
            onChange={(event) => setCategoryKey(event.target.value)}
          />
          {category?.description && <p className="text-sm text-muted">{category.description}</p>}
          <TextField
            label="Vehicle model"
            name="model"
            defaultValue={vehicle?.model}
            placeholder="For example, Tata Ace Gold"
            required
            pattern=".*\S.*"
            maxLength={40}
            error={fields.model}
          />
          <TextField
            label="Registration number"
            name="registration"
            defaultValue={vehicle?.registration}
            hint="For example, KL 53 M 4182"
            required
            autoCapitalize="characters"
            error={registrationError ?? fields.registration}
          />
          <TextField
            label="Maximum load in kg"
            name="maxLoadKg"
            type="number"
            inputMode="numeric"
            min={1}
            max={category?.maxLoadKg ?? 100_000}
            step={1}
            defaultValue={vehicle?.maxLoadKg}
            hint={
              category?.maxLoadKg
                ? `As on the registration. At most ${formatLoad(category.maxLoadKg)} for this type`
                : 'As on the registration'
            }
            required
            error={fields.maxLoadKg}
          />
        </div>
      </Card>

      <Card title="Photos">
        <div className="grid grid-cols-3 gap-3">
          {photos.map(({ id, url }, index) => (
            <div key={id} className="relative aspect-4/3">
              <img
                src={url}
                alt={`Vehicle photo ${index + 1}`}
                className="size-full rounded-xl object-cover"
              />
              <button
                type="button"
                aria-label={`Remove photo ${index + 1}`}
                onClick={() => setPhotos(photos.filter((photo) => photo.id !== id))}
                className="absolute top-0 right-0 grid size-11 place-items-center"
              >
                <span className="grid size-7 place-items-center rounded-full bg-ink text-white">
                  <X className="size-4" />
                </span>
              </button>
            </div>
          ))}
          {photos.length < MAX_PHOTOS && (
            <button
              type="button"
              disabled={isUploading}
              onClick={() => fileRef.current?.click()}
              className="flex aspect-4/3 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line bg-canvas text-xs font-semibold text-muted hover:text-ink disabled:opacity-60"
            >
              <ImagePlus className="size-5" aria-hidden />
              {isUploading ? 'Uploading…' : 'Add photo'}
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          aria-label="Vehicle photo file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => void addPhoto(event.target.files?.[0])}
        />
        <FieldMessage
          hint={`JPEG, PNG or WebP, up to 5 MB each. Customers can see these. At most ${MAX_PHOTOS}.`}
          error={photoError}
        />
      </Card>

      {getFormError(error) && (
        <p role="alert" className="rounded-card bg-danger-soft p-4 text-sm font-semibold text-danger">
          {getFormError(error)}
        </p>
      )}
      <div>
        <Button
          type="submit"
          loading={isPending}
          disabled={isUploading}
          className="min-h-14 w-full text-base"
        >
          {vehicle ? 'Save changes' : 'Add vehicle'}
        </Button>
        {vehicle?.status === 'approved' && (
          <FieldMessage hint="SeatGo has to approve the vehicle again if you change anything except its photos." />
        )}
      </div>
    </form>
  )
}

function DeleteVehicle({ vehicle }: { vehicle: GoodsVehicle }) {
  const navigate = useNavigate()
  const showToast = useUiStore((store) => store.showToast)
  const [isOpen, setIsOpen] = useState(false)
  const { mutateAsync, isPending, error, reset } = useDeleteGoodsVehicle()

  async function confirm() {
    try {
      // Awaited because this page changes as soon as the vehicle is gone.
      await mutateAsync(vehicle.id)
      showToast('Vehicle deleted')
      await navigate(HOME, { replace: true })
    } catch {
      // The error is shown in the sheet.
    }
  }

  return (
    <>
      <Button
        variant="danger"
        className="w-full"
        onClick={() => {
          reset()
          setIsOpen(true)
        }}
      >
        Delete vehicle
      </Button>
      <ConfirmSheet
        open={isOpen}
        title="Delete this vehicle?"
        body={`${vehicle.model}, ${vehicle.registration}, will be removed from your goods transport account.`}
        confirmLabel="Delete vehicle"
        dismissLabel="Keep it"
        loading={isPending}
        error={error}
        onConfirm={() => void confirm()}
        onClose={() => setIsOpen(false)}
      />
    </>
  )
}
