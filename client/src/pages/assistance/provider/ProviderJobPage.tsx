import { useNavigate, useParams } from 'react-router-dom'
import { OpenFileButton } from '@/components/admin/OpenFileButton'
import { AssistanceBadge } from '@/components/assistance/AssistanceBadge'
import { ExtraCharges } from '@/components/assistance/ExtraCharges'
import { PlaceDetails } from '@/components/assistance/PlaceDetails'
import { ActionForm } from '@/components/service/ActionForm'
import { MapView } from '@/components/service/MapView'
import { Notice } from '@/components/service/Notice'
import { PersonCard } from '@/components/service/PersonCard'
import { PhotoUploader } from '@/components/service/PhotoUploader'
import { PriceBreakdown } from '@/components/service/PriceBreakdown'
import { QueryStates } from '@/components/service/QueryStates'
import { ServiceCases } from '@/components/service/ServiceCases'
import { StatusTimeline } from '@/components/service/StatusTimeline'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { PageHeader } from '@/components/ui/PageHeader'
import { usePhotos } from '@/hooks/usePhotos'
import { usePositionSharing } from '@/hooks/usePositionSharing'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { ASSISTANCE_LABELS, COMPLAINT_TOPICS, isAssistanceOver, VEHICLE_KINDS } from '@/lib/assistance'
import { CHARGE_FIELDS, chargeSchema, startCodeSchema, toLines } from '@/lib/assistanceSchemas'
import { REASON, reasonSchema } from '@/lib/serviceSchemas'
import { providerApi } from '@/services/assistance.api'
import { callEndpoint } from '@/services/contract'
import type { AssistanceJob, AssistanceStatus } from '@/types/assistance'

type Move = 'en_route' | 'arrived' | 'loaded' | 'delivered' | 'completed'
const MOVES: Record<Move, { label: string; title: string; done: string }> = {
  en_route: { label: 'I am on my way', title: 'Leaving now?', done: 'The customer knows that you are coming' },
  arrived: { label: 'I have arrived', title: 'Are you next to the vehicle?', done: 'Marked as arrived' },
  loaded: { label: 'Vehicle is loaded', title: 'Is the vehicle loaded and secured?', done: 'Marked as loaded' },
  delivered: { label: 'Vehicle is delivered', title: 'Is the vehicle at its destination?', done: 'Marked as delivered' },
  completed: { label: 'Work is done', title: 'Is the work done?', done: 'Job marked as done' },
}

/** The next step. Towing has two more steps than a repair. Starting needs the code instead. */
function getNextMove({ status, service }: AssistanceJob): Move | undefined {
  if (status === 'assigned') return 'en_route'
  if (status === 'en_route') return 'arrived'
  if (status === 'in_progress') return service.needsDestination ? 'loaded' : 'completed'
  if (status === 'loaded') return 'delivered'
  if (status === 'delivered') return 'completed'
  return undefined
}
const WORKING: AssistanceStatus[] = ['arrived', 'in_progress', 'loaded', 'delivered']
const BEFORE_START: AssistanceStatus[] = ['assigned', 'en_route', 'arrived']
const SHARED: AssistanceStatus[] = ['assigned', 'en_route', 'loaded']

export function ProviderJobPage() {
  const { code = '' } = useParams()
  const query = useServiceQuery(providerApi.job, { code }, undefined, {
    refreshMs: (data) => (data && isAssistanceOver(data.status) ? false : 15_000),
  })
  return (
    <PageContainer>
      <PageHeader title="Job" description={code} backTo="/assistance/provider/jobs" />
      <QueryStates query={query}>{(job) => <Job job={job} />}</QueryStates>
    </PageContainer>
  )
}

function Job({ job }: { job: AssistanceJob }) {
  const { id: code, status, service, vehicle, customer, location, destination, price, extras } = job
  const setStatus = useServiceAction(providerApi.setStatus)
  const start = useServiceAction(providerApi.start)
  const addExtra = useServiceAction(providerApi.addExtra)
  const giveUp = useServiceAction(providerApi.giveUp)
  const complain = useServiceAction(providerApi.complain)
  const problem = usePositionSharing(SHARED.includes(status))
  const navigate = useNavigate()
  const move = job.isQuotePending ? undefined : getNextMove(job)
  const isWaiting = extras.some((extra) => extra.status === 'waiting')
  const target = destination?.pin && ['loaded', 'delivered'].includes(status) ? destination.pin : location.pin

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{service.name}</h2>
        <AssistanceBadge status={status} />
      </div>
      {!job.isSafe && BEFORE_START.includes(status) && (
        <Notice tone="danger">The customer may be close to traffic. Take care when you arrive.</Notice>
      )}
      {problem && <Notice tone="warning">{problem}</Notice>}
      {job.isQuotePending && <Notice tone="warning">Wait here. The customer has not accepted your quote yet.</Notice>}
      {move && (
        <ActionForm
          className="w-full"
          label={MOVES[move].label}
          title={MOVES[move].title}
          confirmLabel={MOVES[move].label}
          doneMessage={MOVES[move].done}
          disabled={move === 'completed' && isWaiting}
          onSubmit={() => setStatus({ code }, { status: move })}
        />
      )}
      {move === 'completed' && isWaiting && (
        <p className="text-sm text-muted">Wait until the customer has answered your extra charge.</p>
      )}
      {status === 'arrived' && (
        <ActionForm
          className="w-full"
          label="Enter start code"
          title="Start the work"
          body="Ask the customer for the code on their screen."
          confirmLabel="Start work"
          doneMessage="Work started"
          fields={[{ name: 'startCode', label: 'Start code', maxLength: 6 }]}
          schema={startCodeSchema}
          onSubmit={(values) => start({ code }, values)}
        />
      )}
      {status === 'completed' && <Notice>Waiting for the customer to confirm.</Notice>}

      <Card title="Customer">
        <PersonCard person={{ id: code, ...customer }} details={`${vehicle.model}, ${vehicle.registration}`} />
        <div className="mt-4 space-y-3 border-t border-line pt-4">
          <PlaceDetails label="Vehicle is at" place={location} />
          {destination && <PlaceDetails label="Take it to" place={destination} />}
        </div>
        {target && <MapView label="Map with the place to go to" markers={[{ id: 'target', label: 'Go here', ...target }]} />}
      </Card>
      <Card title="Problem">
        <p className="wrap-break-word">{job.description}</p>
        <DetailList items={[['Kind of vehicle', VEHICLE_KINDS[vehicle.kind]], ['Colour', vehicle.colour ?? 'Not given']]} />
        <Photos code={code} ids={job.photoIds} />
      </Card>
      {price && (
        <Card title="Price">
          <PriceBreakdown price={price} />
        </Card>
      )}
      {(extras.length > 0 || WORKING.includes(status)) && (
        <Card title="Extra charges">
          {extras.length > 0 && <ExtraCharges extras={extras} />}
          {WORKING.includes(status) && !isWaiting && (
            <ActionForm
              variant="secondary"
              className="mt-3 w-full"
              label="Ask for an extra charge"
              title="Ask for an extra charge"
              body="Do not start this work before the customer approves it."
              confirmLabel="Ask the customer"
              doneMessage="The customer has been asked"
              fields={CHARGE_FIELDS}
              schema={chargeSchema}
              onSubmit={({ reason, ...amounts }) => addExtra({ code }, { reason, lines: toLines(amounts) })}
            />
          )}
        </Card>
      )}
      <Card title="Photos of your work">
        <h3 className="text-sm text-muted">Before</h3>
        <Photos code={code} ids={job.beforePhotoIds} />
        {WORKING.includes(status) && <AddPhotos code={code} stage="before" />}
        <h3 className="mt-4 text-sm text-muted">After</h3>
        <Photos code={code} ids={job.afterPhotoIds} />
        {WORKING.slice(1).includes(status) && <AddPhotos code={code} stage="after" />}
      </Card>
      <Card title="Progress">
        <StatusTimeline history={job.history} labels={ASSISTANCE_LABELS} />
      </Card>
      <Card title="Problems">
        <ServiceCases complaints={job.complaints} categories={COMPLAINT_TOPICS} onSend={(input) => complain({ code }, input)} />
      </Card>
      {BEFORE_START.includes(status) && (
        <ActionForm
          variant="danger"
          className="w-full"
          label="Give up this job"
          title="Give up this job?"
          body="SeatGo looks for someone else. Call the customer first if you can."
          confirmLabel="Give up"
          doneMessage="The job was given back"
          fields={REASON}
          schema={reasonSchema}
          onSubmit={async (values) => {
            await giveUp({ code }, values)
            void navigate('/assistance/provider', { replace: true })
          }}
        />
      )}
    </div>
  )
}

function Photos({ code, ids }: { code: string; ids: string[] }) {
  if (ids.length === 0) return <p className="text-sm text-muted">No photos.</p>
  return (
    <div className="flex flex-wrap gap-x-5">
      {ids.map((id, index) => (
        <OpenFileButton
          key={id}
          label={`Photo ${index + 1}`}
          getUrl={async () => (await callEndpoint(providerApi.jobFile, { code, id })).url}
        />
      ))}
    </div>
  )
}

function AddPhotos({ code, stage }: { code: string; stage: 'before' | 'after' }) {
  const send = useServiceAction(providerApi.addPhotos)
  const photos = usePhotos()
  return (
    <ActionForm
      variant="secondary"
      className="mt-2"
      label={`Add photos from ${stage} the work`}
      title={`Photos from ${stage} the work`}
      confirmLabel="Save photos"
      doneMessage="Photos saved"
      isBusy={photos.isBusy || photos.ids.length === 0}
      onSubmit={async () => {
        await send({ code }, { stage, photoIds: photos.ids })
        photos.props.onChange(() => [])
      }}
    >
      <PhotoUploader label="Photos" purpose="assistance_photo" {...photos.props} />
    </ActionForm>
  )
}
