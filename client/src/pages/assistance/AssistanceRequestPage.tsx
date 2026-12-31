import { useParams } from 'react-router-dom'
import { z } from 'zod'
import { OpenFileButton } from '@/components/admin/OpenFileButton'
import { ExtraCharges } from '@/components/assistance/ExtraCharges'
import { PlaceDetails } from '@/components/assistance/PlaceDetails'
import { ActionForm } from '@/components/service/ActionForm'
import { EmergencyNotice } from '@/components/service/EmergencyNotice'
import { MapView, type MapMarker } from '@/components/service/MapView'
import { Notice } from '@/components/service/Notice'
import { PersonCard } from '@/components/service/PersonCard'
import { PriceBreakdown } from '@/components/service/PriceBreakdown'
import { QueryStates } from '@/components/service/QueryStates'
import { ReviewAction } from '@/components/service/ReviewAction'
import { ServiceCases } from '@/components/service/ServiceCases'
import { StatusPanel } from '@/components/service/StatusPanel'
import { StatusTimeline } from '@/components/service/StatusTimeline'
import { ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { PageHeader } from '@/components/ui/PageHeader'
import { useNow } from '@/hooks/useNow'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import {
  ASSISTANCE_LABELS,
  COMPLAINT_TOPICS,
  getAssistancePanel,
  isAssistanceOver,
  VEHICLE_KINDS,
} from '@/lib/assistance'
import { formatRemaining } from '@/lib/dateTime'
import { formatRupees } from '@/lib/format'
import { formatDateTime } from '@/lib/goods'
import { optionalText } from '@/lib/serviceSchemas'
import { customerApi } from '@/services/assistance.api'
import { callEndpoint } from '@/services/contract'
import type { AssistanceRequest } from '@/types/assistance'

export function AssistanceRequestPage() {
  const { code = '' } = useParams()
  const query = useServiceQuery(customerApi.request, { code }, undefined, {
    // Live updates come through the socket. This covers the times when it is down.
    refreshMs: (data) => (data && isAssistanceOver(data.status) ? false : 10_000),
  })
  return (
    <PageContainer>
      <PageHeader title="Your request" description={code} backTo="/assistance" />
      <QueryStates query={query}>{(request) => <Details request={request} />}</QueryStates>
    </PageContainer>
  )
}

function Details({ request }: { request: AssistanceRequest }) {
  const { id: code, status, service, vehicle, helper, price, quote, extras, location, destination } = request
  const cancel = useServiceAction(customerApi.cancel)
  const escalate = useServiceAction(customerApi.escalate)
  const answerExtra = useServiceAction(customerApi.answerExtra)
  const confirm = useServiceAction(customerApi.confirm)
  const review = useServiceAction(customerApi.review)
  const complain = useServiceAction(customerApi.complain)
  const isOver = isAssistanceOver(status)
  const waiting = extras.filter((extra) => extra.status === 'waiting')
  const isSearching = status === 'searching' || status === 'needs_operator'
  const photos = [...request.photoIds, ...request.beforePhotoIds, ...request.afterPhotoIds]

  return (
    <div className="space-y-4">
      {!isOver && <EmergencyNotice />}
      <StatusPanel panel={getAssistancePanel(request)} />
      {request.cancelReason && <Notice tone="warning">Reason: {request.cancelReason}</Notice>}

      {request.startCode && status === 'arrived' && (
        <Card title="Start code">
          <p className="text-4xl font-extrabold tracking-[0.3em]">{request.startCode}</p>
          <p className="mt-1 text-sm text-muted">
            Give it only to the provider next to your vehicle. The work starts with it.
          </p>
        </Card>
      )}
      {quote && <QuoteCard code={code} quote={quote} />}
      {waiting.length > 0 && (
        <Card title="Your approval is needed" className="border-2 border-accent">
          <p className="mb-3 text-sm text-muted">Nothing is added to your price unless you approve it.</p>
          <ExtraCharges
            extras={waiting}
            renderActions={(extra) => (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <ActionForm
                  variant="secondary"
                  label="Decline"
                  title="Decline this charge?"
                  body="The provider continues without this work or these parts."
                  confirmLabel="Decline"
                  doneMessage="Charge declined"
                  onSubmit={() => answerExtra({ code, id: extra.id }, { isApproved: false })}
                />
                <ActionForm
                  label="Approve"
                  title={`Approve ${formatRupees(extra.total)}?`}
                  body={
                    price
                      ? `Your total goes from ${formatRupees(price.total)} to ${formatRupees(price.total + extra.total)}.`
                      : 'This is added to your price.'
                  }
                  confirmLabel={`Approve ${formatRupees(extra.total)}`}
                  doneMessage="Charge approved"
                  onSubmit={() => answerExtra({ code, id: extra.id }, { isApproved: true })}
                />
              </div>
            )}
          />
        </Card>
      )}
      {status === 'completed' && (
        <ActionForm
          className="w-full"
          label="Confirm that it is done"
          title="Is the work done?"
          body="Confirm only when you have checked your vehicle."
          confirmLabel="Yes, it is done"
          doneMessage="Thank you for confirming"
          onSubmit={() => confirm({ code })}
        />
      )}
      {status === 'searching' && (
        <Card title="Taking too long?">
          <p className="mb-3 text-sm text-muted">Our staff can look for a provider themselves.</p>
          <ActionForm
            variant="secondary"
            className="w-full"
            label="Ask SeatGo to step in"
            title="Ask SeatGo to step in?"
            body="Our staff will look for help. The search continues."
            confirmLabel="Ask SeatGo"
            doneMessage="SeatGo has been told"
            onSubmit={() => escalate({ code })}
          />
        </Card>
      )}
      {request.supportPhone && (isSearching || status === 'no_provider') && (
        <a href={`tel:${request.supportPhone}`} className="block p-2 text-center font-bold text-primary-dark underline">
          Call SeatGo: {request.supportPhone}
        </a>
      )}
      {(status === 'no_provider' || status === 'cancelled') && (
        <ButtonLink to={`/assistance/new?service=${encodeURIComponent(service.key)}`} className="w-full">
          Ask again
        </ButtonLink>
      )}

      {helper && (
        <Card title="Your provider">
          <PersonCard
            person={helper}
            details={
              <>
                {helper.vehicle && (
                  <p>
                    {helper.vehicle.model}, <strong className="text-ink">{helper.vehicle.registration}</strong>
                  </p>
                )}
                <p>{helper.jobsCompleted} jobs done</p>
              </>
            }
          />
        </Card>
      )}
      {!isOver && !isSearching && helper && <LiveMap request={request} />}

      {price && (
        <Card title="Price">
          <PriceBreakdown price={price} />
        </Card>
      )}
      {extras.length > waiting.length && (
        <Card title="Extra charges">
          <ExtraCharges extras={extras.filter((extra) => extra.status !== 'waiting')} />
        </Card>
      )}
      <Card title="Details">
        <DetailList
          items={[
            ['Kind of help', service.name],
            ['Vehicle', `${vehicle.model}, ${vehicle.registration}`],
            ['Kind', VEHICLE_KINDS[vehicle.kind]],
            ['Problem', request.description],
          ]}
        />
        <div className="mt-4 space-y-3 border-t border-line pt-4">
          <PlaceDetails label="Vehicle is at" place={location} />
          {destination && <PlaceDetails label="Take it to" place={destination} />}
        </div>
        {photos.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-x-5 border-t border-line pt-2">
            {photos.map((id, index) => (
              <OpenFileButton
                key={id}
                label={`Photo ${index + 1}`}
                getUrl={async () => (await callEndpoint(customerApi.file, { code, id })).url}
              />
            ))}
          </div>
        )}
      </Card>
      <Card title="Progress">
        <StatusTimeline history={request.history} labels={ASSISTANCE_LABELS} />
      </Card>

      {status === 'closed' && !request.hasReview && (
        <ReviewAction subject={helper?.name ?? 'the provider'} onSend={(input) => review({ code }, input)} />
      )}
      {!isSearching && (
        <Card title="Problems">
          <ServiceCases
            complaints={request.complaints}
            categories={COMPLAINT_TOPICS}
            onSend={(input) => complain({ code }, input)}
          />
        </Card>
      )}
      {request.cancellation.isAllowed && (
        <ActionForm
          variant="danger"
          className="w-full"
          label="Cancel this request"
          title="Cancel this request?"
          body={
            request.cancellation.charge > 0
              ? `Cancelling now costs ${formatRupees(request.cancellation.charge)}. It is free in an emergency.`
              : (request.cancellation.note ?? 'Cancelling is free right now.')
          }
          confirmLabel="Cancel request"
          doneMessage="Request cancelled"
          fields={[
            { name: 'isEmergency', label: 'Because of an emergency', type: 'switch', hint: 'For example, you had to leave for safety. This is free.' },
            { name: 'reason', label: 'Reason (optional)', type: 'textarea', maxLength: 300 },
          ]}
          schema={z.object({ isEmergency: z.boolean(), reason: optionalText() })}
          onSubmit={(values) => cancel({ code }, values)}
        />
      )}
    </div>
  )
}

function QuoteCard({ code, quote }: { code: string; quote: NonNullable<AssistanceRequest['quote']> }) {
  const answer = useServiceAction(customerApi.answerQuote)
  const left = quote.expiresAt - useNow()
  const send = (isAccepted: boolean) => () => answer({ code, id: quote.id }, { isAccepted })
  return (
    <Card title="Quote from the provider" className="border-2 border-accent">
      <PriceBreakdown price={quote.price} />
      {quote.note && <p className="mt-2 text-[15px] wrap-break-word">{quote.note}</p>}
      <p className="mt-2 text-sm font-semibold" role="timer">
        {left > 0 ? `Answer within ${formatRemaining(left)}` : 'This quote has run out.'}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <ActionForm
          variant="secondary"
          label="Decline"
          title="Decline this quote?"
          body="We look for another provider."
          confirmLabel="Decline"
          doneMessage="Quote declined"
          disabled={left <= 0}
          onSubmit={send(false)}
        />
        <ActionForm
          label="Accept"
          title={`Accept ${formatRupees(quote.price.total)}?`}
          body="This becomes your agreed price. Anything more needs your approval."
          confirmLabel="Accept quote"
          doneMessage="Quote accepted"
          disabled={left <= 0}
          onSubmit={send(true)}
        />
      </div>
    </Card>
  )
}

/** Shows only positions that were really sent. */
function LiveMap({ request: { location, destination, helper, status } }: { request: AssistanceRequest }) {
  const now = useNow(30_000)
  const position = helper?.position
  const isOld = position !== undefined && now - position.updatedAt > 120_000
  const markers: MapMarker[] = [
    ...(location.pin ? [{ id: 'vehicle', label: 'Your vehicle', ...location.pin }] : []),
    ...(destination?.pin ? [{ id: 'destination', label: 'Destination', tone: 'danger' as const, ...destination.pin }] : []),
    ...(position ? [{ id: 'helper', label: helper!.name, tone: 'accent' as const, lat: position.lat, lng: position.lng }] : []),
  ]
  return (
    <Card title="Map">
      {markers.length > 0 && <MapView label="Map with your vehicle and the provider" markers={markers} />}
      <p className="mt-3 text-sm text-muted">
        {position
          ? `Last position: ${formatDateTime(position.updatedAt)}${isOld ? '. This is old, so the provider may be somewhere else.' : ''}`
          : 'The provider’s position is not available. Call if you need to know where they are.'}
      </p>
      {status === 'en_route' && helper?.etaAt && (
        <p className="font-semibold">Expected at {formatDateTime(helper.etaAt)}</p>
      )}
    </Card>
  )
}
