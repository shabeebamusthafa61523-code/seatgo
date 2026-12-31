import { Truck } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { AdminRow } from '@/components/admin/AdminList'
import { ActionForm } from '@/components/service/ActionForm'
import { ItemBadge } from '@/components/service/badges'
import { DocumentList } from '@/components/service/DocumentList'
import { Gallery } from '@/components/service/Gallery'
import { Notice } from '@/components/service/Notice'
import { PhotoUploader } from '@/components/service/PhotoUploader'
import { QueryStates } from '@/components/service/QueryStates'
import { SchemaForm } from '@/components/service/SchemaForm'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { StateMessage } from '@/components/ui/StateMessage'
import { usePhotos } from '@/hooks/usePhotos'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { SERVICE_VEHICLE_FIELDS, serviceVehicleSchema } from '@/lib/assistanceSchemas'
import { providerApi } from '@/services/assistance.api'
import { callEndpoint } from '@/services/contract'
import { useUiStore } from '@/stores/ui.store'
import type { AssistanceVehicle } from '@/types/assistance'

const BASE = '/assistance/provider/vehicles'

export function ProviderVehiclesPage() {
  const query = useServiceQuery(providerApi.vehicles)
  return (
    <PageContainer>
      <PageHeader
        title="Vehicles and equipment"
        backTo="/assistance/provider"
        action={<ButtonLink to={`${BASE}/new`}>Add</ButtonLink>}
      />
      <QueryStates query={query}>
        {(vehicles) =>
          vehicles.length === 0 ? (
            <StateMessage icon={Truck} title="No vehicles yet" body="Add the vehicle you drive to customers." />
          ) : (
            <ul className="divide-y divide-line rounded-card bg-white px-4 shadow-card">
              {vehicles.map(({ id, model, registration, type, status }) => (
                <li key={id}>
                  <AdminRow
                    to={`${BASE}/${id}`}
                    title={model}
                    body={`${registration}, ${type}`}
                    badge={<ItemBadge status={status} />}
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

export function ProviderVehiclePage() {
  const { vehicleId } = useParams()
  const query = useServiceQuery(providerApi.vehicles, undefined, undefined, { enabled: Boolean(vehicleId) })
  if (!vehicleId) {
    return (
      <PageContainer>
        <PageHeader title="Add a vehicle" backTo={BASE} />
        <VehicleForm />
      </PageContainer>
    )
  }
  return (
    <PageContainer>
      <PageHeader title="Vehicle" backTo={BASE} />
      <QueryStates query={query}>
        {(vehicles) => {
          const vehicle = vehicles.find(({ id }) => id === vehicleId)
          return vehicle ? (
            <VehicleDetails vehicle={vehicle} />
          ) : (
            <StateMessage icon={Truck} title="Vehicle not found" body="It may have been removed." />
          )
        }}
      </QueryStates>
    </PageContainer>
  )
}

function VehicleDetails({ vehicle }: { vehicle: AssistanceVehicle }) {
  const { id, model, photos, documents, requiredDocuments, status, rejectionReason } = vehicle
  const navigate = useNavigate()
  const addDocument = useServiceAction(providerApi.addVehicleDocument)
  const remove = useServiceAction(providerApi.removeVehicle)
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{model}</h2>
        <ItemBadge status={status} />
      </div>
      {rejectionReason && <Notice tone="danger">{rejectionReason}</Notice>}
      <Gallery photos={photos} label={model} />
      <Card title="Documents">
        <DocumentList
          requirements={requiredDocuments}
          documents={documents}
          purpose="assistance_document"
          onSubmit={(input) => addDocument({ id }, input)}
          getUrl={async (documentId) => (await callEndpoint(providerApi.documentUrl, { id: documentId })).url}
        />
      </Card>
      <VehicleForm vehicle={vehicle} />
      <ActionForm
        variant="danger"
        className="w-full"
        label="Remove this vehicle"
        title={`Remove ${model}?`}
        confirmLabel="Remove"
        doneMessage="Vehicle removed"
        onSubmit={async () => {
          await remove({ id })
          void navigate(BASE, { replace: true })
        }}
      />
    </div>
  )
}

function VehicleForm({ vehicle }: { vehicle?: AssistanceVehicle }) {
  const navigate = useNavigate()
  const showToast = useUiStore((state) => state.showToast)
  const add = useServiceAction(providerApi.addVehicle)
  const update = useServiceAction(providerApi.updateVehicle)
  const photos = usePhotos(vehicle?.photos)
  return (
    <Card title={vehicle ? 'Change details' : undefined}>
      {vehicle?.status === 'approved' && (
        <p className="mb-4 text-sm text-muted">SeatGo has to approve the vehicle again after a change.</p>
      )}
      <SchemaForm
        fields={SERVICE_VEHICLE_FIELDS}
        schema={serviceVehicleSchema}
        defaults={vehicle}
        submitLabel={vehicle ? 'Save changes' : 'Add vehicle'}
        isBusy={photos.isBusy}
        onSubmit={async (values) => {
          const input = { ...values, photoIds: photos.ids }
          const saved = await (vehicle ? update({ id: vehicle.id }, input) : add(undefined, input))
          showToast('Vehicle saved')
          if (!vehicle) void navigate(`${BASE}/${saved.id}`, { replace: true })
        }}
      >
        <PhotoUploader label="Photos of the vehicle and equipment" purpose="assistance_photo" {...photos.props} />
      </SchemaForm>
    </Card>
  )
}
