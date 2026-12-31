import { Link, useParams } from 'react-router-dom'
import { AdminList, AdminRow } from '@/components/admin/AdminList'
import { SearchField } from '@/components/admin/SearchField'
import { VehicleBadge } from '@/components/rental/RentalBadge'
import { RateList } from '@/components/rental/VehicleRates'
import { DecisionButtons } from '@/components/service/DecisionButtons'
import { DocumentDecisions } from '@/components/service/DocumentDecisions'
import { FilterSelect } from '@/components/service/FilterSelect'
import { Gallery } from '@/components/service/Gallery'
import { Notice } from '@/components/service/Notice'
import { QueryStates } from '@/components/service/QueryStates'
import { SuspendButton } from '@/components/service/SuspendButton'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { PageHeader } from '@/components/ui/PageHeader'
import { useListParams } from '@/hooks/useAdmin'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { formatFullDate, today, toTimestamp } from '@/lib/date'
import { FUELS, VEHICLE_LOOKS } from '@/lib/rental'
import { callEndpoint } from '@/services/contract'
import { rentalAdminApi } from '@/services/rental.api'

const STATUSES = [
  { value: '', label: 'All' },
  { value: 'expiring', label: 'Papers ending soon' },
  ...Object.entries(VEHICLE_LOOKS).map(([value, { label }]) => ({ value, label })),
]

export function RentalAdminVehiclesPage() {
  const params = useListParams()
  const status = params.get('status')
  const search = params.get('search')
  const query = useServiceQuery(rentalAdminApi.vehicles, undefined, { page: params.page, status, search })
  return (
    <PageContainer>
      <PageHeader title="Rental vehicles" backTo="/admin/rentals" />
      <div className="mb-4">
        <SearchField key={search} label="Number plate, model or operator" placeholder="Search vehicles" value={search} onSearch={(value) => params.set({ search: value })} />
      </div>
      <FilterSelect label="Status" options={STATUSES} value={status} onChange={(value) => params.set({ status: value })} />
      <AdminList query={query} empty="No vehicles match." onPage={(page) => params.set({ page: String(page) })}>
        {({ id, name, registration, operatorName, nextExpiry, status: vehicleStatus }) => (
          <AdminRow
            to={`/admin/rentals/vehicles/${id}`}
            title={`${name}, ${registration}`}
            body={[
              operatorName,
              nextExpiry && `${nextExpiry < today() ? 'papers ended' : 'papers until'} ${formatFullDate(toTimestamp(nextExpiry, 0))}`,
            ].filter(Boolean).join(', ')}
            badge={<VehicleBadge status={vehicleStatus} />}
          />
        )}
      </AdminList>
    </PageContainer>
  )
}

export function RentalAdminVehiclePage() {
  const { vehicleId: id = '' } = useParams()
  const query = useServiceQuery(rentalAdminApi.vehicle, { id })
  const decide = useServiceAction(rentalAdminApi.decideVehicle)
  const decideDocument = useServiceAction(rentalAdminApi.decideDocument)
  const suspend = useServiceAction(rentalAdminApi.suspendVehicle)
  return (
    <PageContainer>
      <PageHeader title="Rental vehicle" backTo="/admin/rentals/vehicles" />
      <QueryStates query={query}>
        {(vehicle) => (
          <div className="space-y-4">
            {vehicle.rejectionReason && <Notice tone="danger">{vehicle.rejectionReason}</Notice>}
            <Gallery photos={vehicle.photos} label={vehicle.name} />
            <Card title={vehicle.name} action={<VehicleBadge status={vehicle.status} />}>
              <DetailList
                items={[
                  ['Number plate', vehicle.registration],
                  ['Category', vehicle.category],
                  ['Year', String(vehicle.year)],
                  ['Seats and bags', `${vehicle.seats} and ${vehicle.luggage}`],
                  ['Fuel', FUELS.find(({ value }) => value === vehicle.fuel)?.label ?? vehicle.fuel],
                  ['Chauffeur', vehicle.hasChauffeur ? 'Yes' : 'No, so it stays hidden'],
                ]}
              />
              <Link to={`/admin/rentals/operators/${vehicle.operator.id}`} className="inline-flex min-h-11 items-center font-bold text-primary-dark hover:underline">
                {vehicle.operator.name}
              </Link>
              <DecisionButtons
                subject="vehicle"
                canApprove={vehicle.status === 'pending' || vehicle.status === 'rejected'}
                canReject={vehicle.status === 'pending' || vehicle.status === 'approved'}
                onApprove={() => decide({ id }, { status: 'approved', revision: vehicle.revision })}
                onReject={(reason) => decide({ id }, { status: 'rejected', revision: vehicle.revision, reason })}
              />
            </Card>
            <Card title="Registration, insurance and permit">
              <DocumentDecisions
                documents={vehicle.documents}
                requirements={vehicle.requiredDocuments}
                getUrl={async (documentId) => (await callEndpoint(rentalAdminApi.documentUrl, { id: documentId })).url}
                onDecide={(documentId, decision) => decideDocument({ id: documentId }, decision)}
              />
            </Card>
            <Card title="Prices">
              {vehicle.rates ? <RateList rates={vehicle.rates} /> : <p className="text-sm text-muted">No prices yet.</p>}
            </Card>
            <SuspendButton
              service="rentals"
              isSuspended={vehicle.status === 'suspended'}
              onChange={(input) => suspend({ id }, input)}
            />
          </div>
        )}
      </QueryStates>
    </PageContainer>
  )
}
