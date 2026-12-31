import { useParams } from 'react-router-dom'
import { AdminList, AdminRow } from '@/components/admin/AdminList'
import { SearchField } from '@/components/admin/SearchField'
import { ItemBadge, ReviewBadge } from '@/components/service/badges'
import { DecisionButtons } from '@/components/service/DecisionButtons'
import { DocumentDecisions } from '@/components/service/DocumentDecisions'
import { FilterSelect } from '@/components/service/FilterSelect'
import { Gallery } from '@/components/service/Gallery'
import { Notice } from '@/components/service/Notice'
import { PersonCard } from '@/components/service/PersonCard'
import { QueryStates } from '@/components/service/QueryStates'
import { StatTiles } from '@/components/service/StatTiles'
import { SuspendButton } from '@/components/service/SuspendButton'
import { VerificationHistory } from '@/components/service/VerificationHistory'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { PageHeader } from '@/components/ui/PageHeader'
import { useListParams } from '@/hooks/useAdmin'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { adminApi } from '@/services/assistance.api'
import { callEndpoint } from '@/services/contract'
import type { AdminAssistanceProvider } from '@/types/assistance'

const STATUSES = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Waiting to be checked' },
  { value: 'verified', label: 'Verified' },
  { value: 'rejected', label: 'Not approved' },
  { value: 'unverified', label: 'Not finished' },
  { value: 'suspended', label: 'Suspended' },
]
const getDocumentUrl = async (id: string) => (await callEndpoint(adminApi.documentUrl, { id })).url

export function AssistanceAdminProvidersPage() {
  const params = useListParams()
  const status = params.get('status')
  const search = params.get('search')
  const query = useServiceQuery(adminApi.providers, undefined, { page: params.page, status, search })
  return (
    <PageContainer>
      <PageHeader title="Assistance providers" backTo="/admin/assistance" />
      <div className="mb-4">
        <SearchField key={search} label="Name, business or phone" placeholder="Search providers" value={search} onSearch={(value) => params.set({ search: value })} />
      </div>
      <FilterSelect label="Status" options={STATUSES} value={status} onChange={(value) => params.set({ status: value })} />
      <AdminList query={query} empty="No providers match." onPage={(page) => params.set({ page: String(page) })}>
        {(provider) => (
          <AdminRow
            to={`/admin/assistance/providers/${provider.id}`}
            title={provider.businessName ?? provider.name}
            body={[
              provider.name,
              provider.area,
              provider.isOnline && 'online',
              provider.skillsToCheck > 0 && `${provider.skillsToCheck} skills to check`,
            ].filter(Boolean).join(', ')}
            badge={provider.isSuspended ? <Badge tone="red">Suspended</Badge> : <ReviewBadge status={provider.status} />}
          />
        )}
      </AdminList>
    </PageContainer>
  )
}

export function AssistanceAdminProviderPage() {
  const { providerId = '' } = useParams()
  const query = useServiceQuery(adminApi.provider, { id: providerId })
  return (
    <PageContainer>
      <PageHeader title="Provider" backTo="/admin/assistance/providers" />
      <QueryStates query={query}>{(provider) => <Details provider={provider} />}</QueryStates>
    </PageContainer>
  )
}

function Details({ provider }: { provider: AdminAssistanceProvider }) {
  const { id, skills, vehicles, documents, requiredDocuments, performance, hours } = provider
  const decideProvider = useServiceAction(adminApi.decideProvider)
  const decideSkill = useServiceAction(adminApi.decideSkill)
  const decideVehicle = useServiceAction(adminApi.decideVehicle)
  const decideDocument = useServiceAction(adminApi.decideDocument)
  const suspend = useServiceAction(adminApi.suspend)

  return (
    <div className="space-y-4">
      {provider.isSuspended && <Notice tone="danger">Suspended: {provider.suspensionReason}</Notice>}
      <Card title="Registration" action={<ReviewBadge status={provider.status} />}>
        <PersonCard
          person={{ id, name: provider.contactName, photoUrl: provider.photoUrl, rating: provider.rating, phone: provider.phone }}
          details={provider.businessName}
        />
        <div className="mt-4">
          <DetailList
            items={[
              ['Address', provider.address],
              ['Email', provider.email ?? 'Not given'],
              ['Starts from', provider.base.landmark],
              ['Travels', `Up to ${provider.radiusKm} km`],
              ['Hours', hours.isAlwaysOpen ? 'Day and night' : `${hours.opensAt} to ${hours.closesAt}`],
              ['Emergencies', provider.takesEmergencies ? 'Yes' : 'No'],
            ]}
          />
        </div>
        {provider.rejectionReason && <p className="mt-2 text-sm text-danger">{provider.rejectionReason}</p>}
        <DecisionButtons
          subject="provider"
          approveLabel="Verify"
          canApprove={provider.status !== 'verified'}
          canReject={provider.status !== 'rejected'}
          onApprove={() => decideProvider({ id }, { status: 'verified' })}
          onReject={(reason) => decideProvider({ id }, { status: 'rejected', reason })}
        />
      </Card>
      <Card title="Skills">
        {skills.length === 0 && <p className="text-sm text-muted">No skills chosen.</p>}
        <ul className="divide-y divide-line">
          {skills.map(({ key, name, status, rejectionReason }) => (
            <li key={key} className="py-4 first:pt-0 last:pb-0">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-bold">{name}</h3>
                <ReviewBadge status={status} />
              </div>
              {rejectionReason && <p className="text-sm">{rejectionReason}</p>}
              <DecisionButtons
                subject={name.toLowerCase()}
                approveLabel="Verify"
                canApprove={status !== 'verified'}
                canReject={status !== 'rejected'}
                onApprove={() => decideSkill({ id, skill: key }, { status: 'verified' })}
                onReject={(reason) => decideSkill({ id, skill: key }, { status: 'rejected', reason })}
              />
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Documents">
        <DocumentDecisions
          documents={documents}
          requirements={requiredDocuments}
          getUrl={getDocumentUrl}
          onDecide={(documentId, decision) => decideDocument({ id: documentId }, decision)}
        />
      </Card>
      {vehicles.map((vehicle) => (
        <Card key={vehicle.id} title={vehicle.model} action={<ItemBadge status={vehicle.status} />}>
          <Gallery photos={vehicle.photos} label={vehicle.model} />
          <div className="my-4">
            <DetailList
              items={[
                ['Type', vehicle.type],
                ['Number plate', vehicle.registration],
                ['Load', vehicle.capacityKg ? `${vehicle.capacityKg} kg` : 'Not given'],
                ['Towing', vehicle.canTow ? `Up to ${vehicle.towCapacityKg} kg` : 'No'],
                ['Equipment', vehicle.equipment ?? 'Not given'],
              ]}
            />
          </div>
          <DocumentDecisions
            documents={vehicle.documents}
            requirements={vehicle.requiredDocuments}
            getUrl={getDocumentUrl}
            onDecide={(documentId, decision) => decideDocument({ id: documentId }, decision)}
          />
          <DecisionButtons
            subject="vehicle"
            canApprove={vehicle.status !== 'approved'}
            canReject={vehicle.status !== 'rejected'}
            onApprove={() => decideVehicle({ id: vehicle.id }, { status: 'approved', revision: vehicle.revision })}
            onReject={(reason) =>
              decideVehicle({ id: vehicle.id }, { status: 'rejected', revision: vehicle.revision, reason })
            }
          />
        </Card>
      ))}
      <Card title="Performance">
        <StatTiles
          items={[
            ['Jobs done', String(provider.jobsCompleted)],
            ['Offers taken', `${performance.offersAccepted} of ${performance.offersReceived}`],
            ['Jobs given up', String(performance.cancelled)],
            ['Average arrival', performance.averageArrivalMinutes === undefined ? 'Not known' : `${Math.round(performance.averageArrivalMinutes)} min`],
          ]}
        />
      </Card>
      <Card title="Verification history">
        <VerificationHistory items={provider.history} />
      </Card>
      <SuspendButton service="assistance" isSuspended={provider.isSuspended} onChange={(input) => suspend({ id }, input)} />
    </div>
  )
}
