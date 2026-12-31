import { Link, useParams } from 'react-router-dom'
import { OpenFileButton } from '@/components/admin/OpenFileButton'
import { AssignProvider } from '@/components/assistance/AssignProvider'
import { AssistanceBadge } from '@/components/assistance/AssistanceBadge'
import { ExtraCharges } from '@/components/assistance/ExtraCharges'
import { PlaceDetails } from '@/components/assistance/PlaceDetails'
import { ActionForm } from '@/components/service/ActionForm'
import { DataTable } from '@/components/service/DataTable'
import { PersonCard } from '@/components/service/PersonCard'
import { PriceBreakdown } from '@/components/service/PriceBreakdown'
import { QueryStates } from '@/components/service/QueryStates'
import { StatusTimeline } from '@/components/service/StatusTimeline'
import { CaseBadge } from '@/components/service/badges'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { PageHeader } from '@/components/ui/PageHeader'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { ASSISTANCE_LABELS, COMPLAINT_TOPICS, isAssistanceOver, VEHICLE_KINDS } from '@/lib/assistance'
import { CHARGE_FIELDS, chargeSchema, toLines } from '@/lib/assistanceSchemas'
import { formatDateTime } from '@/lib/goods'
import { REASON, reasonSchema } from '@/lib/serviceSchemas'
import { adminApi } from '@/services/assistance.api'
import { callEndpoint } from '@/services/contract'
import type { AdminAssistanceRequest } from '@/types/assistance'

const OFFERS = {
  sent: 'Waiting for an answer',
  accepted: 'Accepted',
  declined: 'Declined',
  expired: 'Not answered',
  withdrawn: 'Withdrawn',
}

export function AssistanceAdminRequestPage() {
  const { code = '' } = useParams()
  const query = useServiceQuery(adminApi.request, { code })
  return (
    <PageContainer>
      <PageHeader title="Assistance request" description={code} backTo="/admin/assistance/requests" />
      <QueryStates query={query}>{(request) => <Details request={request} />}</QueryStates>
    </PageContainer>
  )
}

function Details({ request }: { request: AdminAssistanceRequest }) {
  const { id: code, status, service, vehicle, customer, helper, price, extras, offers, complaints } = request
  const restart = useServiceAction(adminApi.restart)
  const cancel = useServiceAction(adminApi.cancel)
  const adjust = useServiceAction(adminApi.adjust)
  const isOver = isAssistanceOver(status)
  const files: [string, string[]][] = [
    ['From the customer', request.photoIds],
    ['Before the work', request.beforePhotoIds],
    ['After the work', request.afterPhotoIds],
  ]
  return (
    <div className="space-y-4">
      <Card title={service.name} action={<AssistanceBadge status={status} />}>
        <DetailList
          items={[
            ['Vehicle', `${vehicle.model}, ${vehicle.registration}`],
            ['Kind', VEHICLE_KINDS[vehicle.kind]],
            ['Problem', request.description],
            ['Safe place', request.isSafe ? 'Yes' : 'No, or not sure'],
            ['Asked', formatDateTime(request.createdAt)],
            ...(request.cancelReason ? [['Cancelled because', request.cancelReason] as [string, string]] : []),
          ]}
        />
        <div className="mt-4 space-y-3 border-t border-line pt-4">
          <PlaceDetails label="Vehicle is at" place={request.location} />
          {request.destination && <PlaceDetails label="Take it to" place={request.destination} />}
        </div>
      </Card>
      {!isOver && (
        <Card title="Step in">
          <div className="grid gap-3 sm:grid-cols-2">
            {!helper && <AssignProvider code={code} />}
            {!helper && (
              <ActionForm
                variant="secondary"
                label="Search again"
                title="Start the search again?"
                body="Providers nearby are asked again."
                confirmLabel="Search again"
                doneMessage="Search started"
                fields={REASON}
                schema={reasonSchema}
                onSubmit={(values) => restart({ code }, values)}
              />
            )}
            <ActionForm
              variant="danger"
              label="Cancel request"
              title="Cancel this request?"
              body="The customer pays nothing and sees your reason."
              confirmLabel="Cancel request"
              doneMessage="Request cancelled"
              fields={REASON}
              schema={reasonSchema}
              onSubmit={(values) => cancel({ code }, values)}
            />
          </div>
        </Card>
      )}
      <Card title="Customer">
        <PersonCard person={customer} details={`With the vehicle: ${request.contact.name}, ${request.contact.phone}`} />
      </Card>
      {helper && (
        <Card
          title="Provider"
          action={
            <Link to={`/admin/assistance/providers/${helper.id}`} className="text-sm font-bold text-primary-dark hover:underline">
              Open provider
            </Link>
          }
        >
          <PersonCard person={helper} details={helper.vehicle && `${helper.vehicle.model}, ${helper.vehicle.registration}`} />
        </Card>
      )}
      <Card title="Price">
        {price ? <PriceBreakdown price={price} /> : <p className="text-sm text-muted">No price is agreed.</p>}
        {extras.length > 0 && (
          <div className="mt-4 border-t border-line pt-4">
            <h3 className="mb-2 font-bold">Extra charges</h3>
            <ExtraCharges extras={extras} />
          </div>
        )}
        {price && status !== 'cancelled' && (
          <ActionForm
            variant="secondary"
            className="mt-4 w-full"
            label="Correct the price"
            title="Correct the price"
            body="This replaces the whole price. Both sides are told."
            confirmLabel="Save price"
            doneMessage="Price corrected"
            fields={CHARGE_FIELDS}
            schema={chargeSchema}
            onSubmit={({ reason, ...amounts }) => adjust({ code }, { reason, lines: toLines(amounts) })}
          />
        )}
      </Card>
      <Card title="Photos">
        {files.map(([label, ids]) => (
          <div key={label} className="mb-2">
            <h3 className="text-sm text-muted">{label}</h3>
            {ids.length === 0 && <p className="text-sm">None</p>}
            {ids.map((id, index) => (
              <span key={id} className="mr-5">
                <OpenFileButton label={`Photo ${index + 1}`} getUrl={async () => (await callEndpoint(adminApi.file, { code, id })).url} />
              </span>
            ))}
          </div>
        ))}
      </Card>
      <DataTable
        caption="Offers to providers"
        rows={offers}
        getKey={({ id }) => id}
        empty="Nobody has been asked yet."
        columns={[
          { label: 'Asked', render: ({ providerName }) => providerName },
          { label: 'Round', render: ({ wave }) => wave },
          { label: 'Answer', render: ({ status: offerStatus }) => OFFERS[offerStatus] },
          { label: 'Sent', render: ({ sentAt }) => formatDateTime(sentAt) },
        ]}
      />
      {complaints.length > 0 && (
        <Card title="Complaints">
          {complaints.map(({ id, category, description, status: caseStatus }) => (
            <div key={id} className="py-2">
              <CaseBadge status={caseStatus} />
              <p className="mt-1 wrap-break-word">
                {COMPLAINT_TOPICS[category as keyof typeof COMPLAINT_TOPICS] ?? category}: {description}
              </p>
            </div>
          ))}
          <Link to="/admin/assistance/complaints" className="text-sm font-bold text-primary-dark hover:underline">
            Answer complaints
          </Link>
        </Card>
      )}
      <Card title="History">
        <StatusTimeline history={request.history} labels={ASSISTANCE_LABELS} />
      </Card>
    </div>
  )
}
