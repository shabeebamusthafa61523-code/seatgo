import { CarFront } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { AdminRow } from '@/components/admin/AdminList'
import { VehicleBadge } from '@/components/rental/RentalBadge'
import { VehicleCalendar } from '@/components/rental/VehicleCalendar'
import { VehicleRates } from '@/components/rental/VehicleRates'
import { ActionForm } from '@/components/service/ActionForm'
import { DocumentList } from '@/components/service/DocumentList'
import { Gallery } from '@/components/service/Gallery'
import { Notice } from '@/components/service/Notice'
import { PhotoUploader } from '@/components/service/PhotoUploader'
import { QueryStates } from '@/components/service/QueryStates'
import { SchemaForm } from '@/components/service/SchemaForm'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { SelectField } from '@/components/ui/SelectField'
import { StateMessage } from '@/components/ui/StateMessage'
import { useListParams } from '@/hooks/useAdmin'
import { usePhotos } from '@/hooks/usePhotos'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { RENTAL_VEHICLE_FIELDS, rentalVehicleSchema } from '@/lib/rentalSchemas'
import { callEndpoint } from '@/services/contract'
import { operatorApi, renterApi } from '@/services/rental.api'
import { useUiStore } from '@/stores/ui.store'
import type { RentalVehicle } from '@/types/rental'

const BASE = '/rental/operator/vehicles'

export function OperatorVehiclesPage() {
  const query = useServiceQuery(operatorApi.vehicles)
  return (
    <PageContainer>
      <PageHeader title="My vehicles" backTo="/rental/operator" action={<ButtonLink to={`${BASE}/new`}>Add</ButtonLink>} />
      <QueryStates query={query}>
        {(vehicles) =>
          vehicles.length === 0 ? (
            <StateMessage icon={CarFront} title="No vehicles yet" body="Add a vehicle, its documents and its prices." />
          ) : (
            <ul className="divide-y divide-line rounded-card bg-white px-4 shadow-card">
              {vehicles.map(({ id, name, registration, status, hasRates }) => (
                <li key={id}>
                  <AdminRow
                    to={`${BASE}/${id}`}
                    title={name}
                    body={`${registration}${hasRates ? '' : ', no prices yet'}`}
                    badge={<VehicleBadge status={status} />}
                  />
                </li>
              ))}
            </ul>
          )
        }
      </QueryStates>
    </PageContainer>
  )
}

export function OperatorCalendarPage() {
  const params = useListParams()
  const query = useServiceQuery(operatorApi.vehicles)
  return (
    <PageContainer>
      <PageHeader title="Calendar" backTo="/rental/operator" />
      <QueryStates query={query}>
        {(vehicles) => {
          const vehicle = vehicles.find(({ id }) => id === params.get('vehicle')) ?? vehicles[0]
          return vehicle ? (
            <div className="space-y-4">
              <SelectField
                label="Vehicle"
                options={vehicles.map(({ id, name, registration }) => ({ value: id, label: `${name}, ${registration}` }))}
                value={vehicle.id}
                onChange={(event) => params.set({ vehicle: event.target.value })}
              />
              <VehicleCalendar key={vehicle.id} vehicleId={vehicle.id} />
            </div>
          ) : (
            <StateMessage icon={CarFront} title="No vehicles yet" body="Add a vehicle first." />
          )
        }}
      </QueryStates>
    </PageContainer>
  )
}

export function OperatorVehiclePage() {
  const { vehicleId } = useParams()
  const query = useServiceQuery(operatorApi.vehicles, undefined, undefined, { enabled: Boolean(vehicleId) })
  return (
    <PageContainer>
      <PageHeader title={vehicleId ? 'Vehicle' : 'Add a vehicle'} backTo={BASE} />
      {vehicleId ? (
        <QueryStates query={query}>
          {(vehicles) => {
            const vehicle = vehicles.find(({ id }) => id === vehicleId)
            return vehicle ? (
              <Details vehicle={vehicle} />
            ) : (
              <StateMessage icon={CarFront} title="Vehicle not found" body="It may have been removed." />
            )
          }}
        </QueryStates>
      ) : (
        <VehicleForm />
      )}
    </PageContainer>
  )
}

function Details({ vehicle }: { vehicle: RentalVehicle }) {
  const { id, name, status, photos, documents, requiredDocuments, hasRates, rejectionReason } = vehicle
  const submit = useServiceAction(operatorApi.submitVehicle)
  const pause = useServiceAction(operatorApi.pauseVehicle)
  const addDocument = useServiceAction(operatorApi.addVehicleDocument)
  const missing = [
    ...(photos.length === 0 ? ['photos'] : []),
    ...(hasRates ? [] : ['prices']),
    ...requiredDocuments
      .filter(({ kind, isRequired }) => isRequired && !documents.some((item) => item.kind === kind && item.status !== 'rejected'))
      .map(({ label }) => label),
  ]
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{name}</h2>
        <VehicleBadge status={status} />
      </div>
      {rejectionReason && <Notice tone="danger">{rejectionReason}</Notice>}
      {!vehicle.hasChauffeur && (
        <Notice tone="warning">Customers cannot see this vehicle, because it has no chauffeur.</Notice>
      )}
      {(status === 'draft' || status === 'rejected') && (
        <div>
          <ActionForm
            className="w-full"
            label="Send for approval"
            title="Send for approval?"
            body="SeatGo checks the documents, photos and prices."
            confirmLabel="Send"
            doneMessage="Sent for approval"
            disabled={missing.length > 0}
            onSubmit={() => submit({ id })}
          />
          {missing.length > 0 && <p className="mt-2 text-sm text-muted">Still needed: {missing.join(', ')}</p>}
        </div>
      )}
      {(status === 'approved' || status === 'paused') && (
        <ActionForm
          variant="secondary"
          className="w-full"
          label={status === 'paused' ? 'Show to customers' : 'Hide from customers'}
          title={status === 'paused' ? 'Show this vehicle again?' : 'Hide this vehicle?'}
          body={status === 'paused' ? 'Customers can book it again.' : 'Nobody can book it. Confirmed bookings stay.'}
          confirmLabel={status === 'paused' ? 'Show' : 'Hide'}
          doneMessage="Saved"
          onSubmit={() => pause({ id }, { isPaused: status === 'approved' })}
        />
      )}
      <Gallery photos={photos} label={name} />
      <Card title="Prices">
        <VehicleRates vehicleId={id} />
      </Card>
      <VehicleCalendar vehicleId={id} />
      <Card title="Registration, insurance and permit">
        <DocumentList
          requirements={requiredDocuments}
          documents={documents}
          purpose="rental_document"
          onSubmit={(input) => addDocument({ id }, input)}
          getUrl={async (documentId) => (await callEndpoint(operatorApi.documentUrl, { id: documentId })).url}
        />
      </Card>
      <VehicleForm vehicle={vehicle} />
    </div>
  )
}

function VehicleForm({ vehicle }: { vehicle?: RentalVehicle }) {
  const navigate = useNavigate()
  const showToast = useUiStore((state) => state.showToast)
  const categories = useServiceQuery(renterApi.categories)
  const add = useServiceAction(operatorApi.addVehicle)
  const update = useServiceAction(operatorApi.updateVehicle)
  const photos = usePhotos(vehicle?.photos)
  return (
    <Card title={vehicle ? 'Change details' : undefined}>
      {vehicle?.status === 'approved' && (
        <p className="mb-4 text-sm text-muted">SeatGo has to approve the vehicle again after a change.</p>
      )}
      <QueryStates query={categories}>
        {(items) => (
          <SchemaForm
            fields={[
              { name: 'category', label: 'Category', type: 'select', options: items.map(({ key, name }) => ({ value: key, label: name })) },
              ...RENTAL_VEHICLE_FIELDS,
            ]}
            schema={rentalVehicleSchema}
            defaults={vehicle ?? { hasAc: true, hasChauffeur: true }}
            submitLabel={vehicle ? 'Save changes' : 'Add vehicle'}
            isBusy={photos.isBusy}
            onSubmit={async (values) => {
              const input = { ...values, photoIds: photos.ids }
              const saved = await (vehicle ? update({ id: vehicle.id }, input) : add(undefined, input))
              showToast('Vehicle saved')
              if (!vehicle) void navigate(`${BASE}/${saved.id}`, { replace: true })
            }}
          >
            <PhotoUploader label="Photos" purpose="rental_vehicle_photo" max={10} {...photos.props} />
          </SchemaForm>
        )}
      </QueryStates>
    </Card>
  )
}
