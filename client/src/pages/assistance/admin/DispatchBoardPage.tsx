import { Link } from 'react-router-dom'
import { AssistanceBadge } from '@/components/assistance/AssistanceBadge'
import { AssignProvider } from '@/components/assistance/AssignProvider'
import { DataTable } from '@/components/service/DataTable'
import { MapView, type MapMarker } from '@/components/service/MapView'
import { QueryStates } from '@/components/service/QueryStates'
import { Badge } from '@/components/ui/Badge'
import { PageHeader } from '@/components/ui/PageHeader'
import { Section } from '@/components/ui/Section'
import { useNow } from '@/hooks/useNow'
import { useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { formatRemaining } from '@/lib/dateTime'
import { formatDateTime } from '@/lib/goods'
import { adminApi } from '@/services/assistance.api'
import type { BoardRequest, DispatchBoard } from '@/types/assistance'

export function DispatchBoardPage() {
  const query = useServiceQuery(adminApi.board, undefined, undefined, { refreshMs: 10_000 })
  return (
    <PageContainer wide>
      <PageHeader title="Dispatch board" description="Updates by itself" backTo="/admin/assistance" />
      <QueryStates query={query}>{(board) => <Board board={board} />}</QueryStates>
    </PageContainer>
  )
}

const isStuck = ({ status, failure }: BoardRequest) => status === 'needs_operator' || Boolean(failure)

function Board({ board: { requests, providers } }: { board: DispatchBoard }) {
  const now = useNow()
  const markers: MapMarker[] = [
    ...requests.flatMap((request) =>
      request.pin
        ? [{ id: request.id, label: `${request.serviceName}, ${request.id}`, tone: isStuck(request) ? ('danger' as const) : ('primary' as const), ...request.pin }]
        : [],
    ),
    ...providers.flatMap(({ id, name, position }) =>
      position ? [{ id, label: name, tone: 'accent' as const, lat: position.lat, lng: position.lng }] : [],
    ),
  ]
  const stuck = requests.filter(isStuck)
  const others = requests.filter((request) => !isStuck(request))

  return (
    <div className="space-y-6">
      <MapView label="Map of requests and providers" markers={markers} className="h-80" />
      <p className="text-sm text-muted">
        Blue: request. Red: request that needs you. Orange: provider, at the last position sent.
      </p>
      <Section title={`Need an operator (${stuck.length})`}>
        {stuck.length === 0 ? (
          <p className="text-sm text-muted">Every request is being handled.</p>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {stuck.map((request) => (
              <li key={request.id} className="rounded-card border-2 border-danger bg-white p-4 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-bold">
                    {request.serviceName}, {request.area}
                  </h3>
                  <AssistanceBadge status={request.status} />
                </div>
                <p className="text-sm text-muted">
                  {request.customerName}, since {formatDateTime(request.createdAt)}
                </p>
                {request.failure && <p className="mt-1 text-sm font-semibold text-danger">{request.failure}</p>}
                <p className="mt-1 text-sm">
                  Round {request.wave}: {request.offersSent} asked, {request.offersDeclined} declined
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <AssignProvider code={request.id} />
                  <Link to={`/admin/assistance/requests/${request.id}`} className="inline-flex min-h-11 items-center text-sm font-bold text-primary-dark hover:underline">
                    Open {request.id}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title={`In progress (${others.length})`}>
        <DataTable
          caption="Requests in progress"
          rows={others}
          getKey={({ id }) => id}
          empty="No other open requests."
          columns={[
            {
              label: 'Request',
              render: ({ id, serviceName }) => (
                <Link to={`/admin/assistance/requests/${id}`} className="font-bold text-primary-dark hover:underline">
                  {serviceName}, {id}
                </Link>
              ),
            },
            { label: 'Status', render: ({ status }) => <AssistanceBadge status={status} /> },
            { label: 'Area', render: ({ area }) => area },
            { label: 'Provider', render: ({ helperName }) => helperName ?? 'None yet' },
            { label: 'Round', render: ({ wave, offersSent }) => `${wave}, ${offersSent} asked` },
            {
              label: 'Offers end in',
              render: ({ offerExpiresAt }) => (offerExpiresAt ? formatRemaining(offerExpiresAt - now) : 'No open offers'),
            },
          ]}
        />
      </Section>
      <Section title={`Providers online (${providers.length})`}>
        <DataTable
          caption="Providers online"
          rows={providers}
          getKey={({ id }) => id}
          empty="Nobody is online."
          columns={[
            {
              label: 'Provider',
              render: ({ id, name }) => (
                <Link to={`/admin/assistance/providers/${id}`} className="font-bold text-primary-dark hover:underline">
                  {name}
                </Link>
              ),
            },
            { label: 'State', render: ({ isBusy }) => <Badge tone={isBusy ? 'amber' : 'green'}>{isBusy ? 'On a job' : 'Free'}</Badge> },
            { label: 'Skills', render: ({ skills }) => skills.join(', ') },
            { label: 'Last position', render: ({ position }) => (position ? formatDateTime(position.updatedAt) : 'Not sent') },
          ]}
        />
      </Section>
    </div>
  )
}
