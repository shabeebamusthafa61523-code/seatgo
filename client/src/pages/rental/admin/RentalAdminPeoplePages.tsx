import { Link, useParams } from 'react-router-dom'
import { AdminList, AdminRow } from '@/components/admin/AdminList'
import { SearchField } from '@/components/admin/SearchField'
import { VehicleBadge } from '@/components/rental/RentalBadge'
import { ReviewBadge } from '@/components/service/badges'
import { DecisionButtons } from '@/components/service/DecisionButtons'
import { DocumentDecisions } from '@/components/service/DocumentDecisions'
import { FilterSelect } from '@/components/service/FilterSelect'
import { Notice } from '@/components/service/Notice'
import { PersonCard } from '@/components/service/PersonCard'
import { QueryStates } from '@/components/service/QueryStates'
import { SuspendButton } from '@/components/service/SuspendButton'
import { VerificationHistory } from '@/components/service/VerificationHistory'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { PageHeader } from '@/components/ui/PageHeader'
import { useListParams } from '@/hooks/useAdmin'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { formatFullDate } from '@/lib/date'
import { callEndpoint } from '@/services/contract'
import { rentalAdminApi } from '@/services/rental.api'

const STATUSES = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Waiting to be checked' },
  { value: 'verified', label: 'Verified' },
  { value: 'rejected', label: 'Not approved' },
  { value: 'unverified', label: 'Not finished' },
]
const getDocumentUrl = async (id: string) => (await callEndpoint(rentalAdminApi.documentUrl, { id })).url

export function RentalAdminOperatorsPage() {
  const params = useListParams()
  const status = params.get('status')
  const search = params.get('search')
  const query = useServiceQuery(rentalAdminApi.operators, undefined, { page: params.page, status, search })
  return (
    <PageContainer>
      <PageHeader title="Rental operators" backTo="/admin/rentals" />
      <div className="mb-4">
        <SearchField key={search} label="Name, business or phone" placeholder="Search operators" value={search} onSearch={(value) => params.set({ search: value })} />
      </div>
      <FilterSelect
        label="Status"
        options={[...STATUSES, { value: 'suspended', label: 'Suspended' }]}
        value={status}
        onChange={(value) => params.set({ status: value })}
      />
      <AdminList query={query} empty="No operators match." onPage={(page) => params.set({ page: String(page) })}>
        {(operator) => (
          <AdminRow
            to={`/admin/rentals/operators/${operator.id}`}
            title={operator.businessName ?? operator.name}
            body={`${operator.kind === 'business' ? 'Business' : 'Individual'}, ${operator.name}, ${operator.vehicles} vehicles`}
            badge={operator.isSuspended ? <Badge tone="red">Suspended</Badge> : <ReviewBadge status={operator.status} />}
          />
        )}
      </AdminList>
    </PageContainer>
  )
}

export function RentalAdminOperatorPage() {
  const { operatorId: id = '' } = useParams()
  const query = useServiceQuery(rentalAdminApi.operator, { id })
  const decide = useServiceAction(rentalAdminApi.decideOperator)
  const decideDocument = useServiceAction(rentalAdminApi.decideDocument)
  const suspend = useServiceAction(rentalAdminApi.suspendOperator)
  return (
    <PageContainer>
      <PageHeader title="Operator" backTo="/admin/rentals/operators" />
      <QueryStates query={query}>
        {(operator) => (
          <div className="space-y-4">
            {operator.isSuspended && <Notice tone="danger">Suspended: {operator.suspensionReason}</Notice>}
            <Card title="Application" action={<ReviewBadge status={operator.status} />}>
              <PersonCard
                person={{ id, name: operator.contactName, photoUrl: operator.photoUrl, phone: operator.phone, rating: operator.rating }}
                details={operator.businessName}
              />
              <div className="mt-4">
                <DetailList
                  items={[
                    ['Registered as', operator.kind === 'business' ? 'A business' : 'An individual'],
                    ['Address', operator.address],
                    ['Areas', operator.areas.join(', ')],
                    ['Email', operator.email ?? 'Not given'],
                    ['About', operator.about ?? 'Not given'],
                  ]}
                />
              </div>
              {operator.rejectionReason && <p className="mt-2 text-sm text-danger">{operator.rejectionReason}</p>}
              <DecisionButtons
                subject="operator"
                approveLabel="Verify"
                canApprove={operator.status !== 'verified'}
                canReject={operator.status !== 'rejected'}
                onApprove={() => decide({ id }, { status: 'verified' })}
                onReject={(reason) => decide({ id }, { status: 'rejected', reason })}
              />
            </Card>
            <Card title="Licences and documents">
              <DocumentDecisions
                documents={operator.documents}
                requirements={operator.requiredDocuments}
                getUrl={getDocumentUrl}
                onDecide={(documentId, decision) => decideDocument({ id: documentId }, decision)}
              />
            </Card>
            <Card title="Vehicles">
              {operator.vehicles.length === 0 && <p className="text-sm text-muted">No vehicles.</p>}
              <ul className="divide-y divide-line">
                {operator.vehicles.map(({ id: vehicleId, name, registration, status }) => (
                  <li key={vehicleId}>
                    <AdminRow to={`/admin/rentals/vehicles/${vehicleId}`} title={name} body={registration} badge={<VehicleBadge status={status} />} />
                  </li>
                ))}
              </ul>
            </Card>
            <Card title="Verification history">
              <VerificationHistory items={operator.history} />
            </Card>
            <SuspendButton service="rentals" isSuspended={operator.isSuspended} onChange={(input) => suspend({ id }, input)} />
          </div>
        )}
      </QueryStates>
    </PageContainer>
  )
}

export function RentalAdminRentersPage() {
  const params = useListParams()
  const status = params.get('status') ?? 'pending'
  const query = useServiceQuery(rentalAdminApi.renters, undefined, { page: params.page, status })
  return (
    <PageContainer>
      <PageHeader title="Customer verification" backTo="/admin/rentals" />
      <FilterSelect label="Status" options={STATUSES.slice(1)} value={status} onChange={(value) => params.set({ status: value })} />
      <AdminList query={query} empty="No customers are in this state." onPage={(page) => params.set({ page: String(page) })}>
        {(renter) => (
          <AdminRow
            to={`/admin/rentals/renters/${renter.id}`}
            title={renter.name}
            body={renter.submittedAt ? `Sent ${formatFullDate(renter.submittedAt)}` : 'Not sent'}
            badge={<ReviewBadge status={renter.status} />}
          />
        )}
      </AdminList>
    </PageContainer>
  )
}

export function RentalAdminRenterPage() {
  const { renterId: id = '' } = useParams()
  const query = useServiceQuery(rentalAdminApi.renter, { id })
  const decide = useServiceAction(rentalAdminApi.decideRenter)
  const decideDocument = useServiceAction(rentalAdminApi.decideDocument)
  return (
    <PageContainer>
      <PageHeader title="Customer" backTo="/admin/rentals/renters" />
      <QueryStates query={query}>
        {(renter) => (
          <div className="space-y-4">
            <Card title={renter.name} action={<ReviewBadge status={renter.status} />}>
              <DetailList
                items={[
                  ['Phone', renter.phone],
                  ['Name on document', renter.identity.fullName ?? 'Not asked'],
                  ['Date of birth', renter.identity.dateOfBirth ?? 'Not asked'],
                  ['Address', renter.identity.address ?? 'Not asked'],
                ]}
              />
              <DecisionButtons
                subject="customer"
                approveLabel="Verify"
                canApprove={renter.status !== 'verified'}
                canReject={renter.status !== 'rejected'}
                onApprove={() => decide({ id }, { status: 'verified' })}
                onReject={(reason) => decide({ id }, { status: 'rejected', reason })}
              />
            </Card>
            <Card title="Documents">
              <DocumentDecisions
                documents={renter.documents}
                requirements={renter.requirements}
                getUrl={getDocumentUrl}
                onDecide={(documentId, decision) => decideDocument({ id: documentId }, decision)}
              />
            </Card>
            <Link to={`/admin/users/${id}`} className="font-bold text-primary-dark hover:underline">
              Open the account
            </Link>
          </div>
        )}
      </QueryStates>
    </PageContainer>
  )
}
