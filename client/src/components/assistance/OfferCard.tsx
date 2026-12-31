import { useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { ActionForm } from '@/components/service/ActionForm'
import { Badge } from '@/components/ui/Badge'
import { DetailList } from '@/components/ui/DetailList'
import { useNow } from '@/hooks/useNow'
import { useServiceAction } from '@/hooks/useService'
import { VEHICLE_KINDS } from '@/lib/assistance'
import { CHARGE_FIELDS, chargeSchema, toLines } from '@/lib/assistanceSchemas'
import { formatRemaining } from '@/lib/dateTime'
import { formatRupees } from '@/lib/format'
import { providerApi } from '@/services/assistance.api'
import type { DispatchOffer } from '@/types/assistance'

/** One offer. It has no name, number or exact place, because the API does not send them. */
export function OfferCard({ offer }: { offer: DispatchOffer }) {
  const { id, service, description, area, distanceKm, distanceKind, vehicleKind, isEmergency, earnings } = offer
  const navigate = useNavigate()
  const accept = useServiceAction(providerApi.acceptOffer)
  const decline = useServiceAction(providerApi.declineOffer)
  const left = offer.expiresAt - useNow()
  const isGone = left <= 0
  const open = (job: { id: string }) => void navigate(`/assistance/provider/jobs/${job.id}`)

  return (
    <article className="rounded-card border-2 border-primary bg-white p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-bold">{service.name}</h3>
        <span role="timer" className="font-extrabold tabular-nums" aria-label="Time left to answer">
          {isGone ? 'Expired' : formatRemaining(left)}
        </span>
      </div>
      {isEmergency && <Badge tone="red">Urgent</Badge>}
      <p className="my-2 text-[15px] wrap-break-word">{description}</p>
      <DetailList
        items={[
          ['Area', area],
          ['Distance', `About ${Math.round(distanceKm)} km${distanceKind === 'straight_line' ? ' in a straight line' : ''}`],
          ['Vehicle', VEHICLE_KINDS[vehicleKind]],
          ['You earn', earnings === undefined ? 'You send a quote' : formatRupees(earnings)],
        ]}
      />
      <p className="mt-2 text-sm text-muted">You see the exact place and number when the job is yours.</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <ActionForm
          variant="secondary"
          label="Decline"
          title="Decline this offer?"
          confirmLabel="Decline"
          doneMessage="Offer declined"
          disabled={isGone}
          onSubmit={() => decline({ id })}
        />
        {earnings === undefined ? (
          <ActionForm
            label="Send a quote"
            title="Send a quote"
            body="The customer decides before you start."
            confirmLabel="Take the job with this quote"
            doneMessage="Quote sent"
            disabled={isGone}
            fields={CHARGE_FIELDS}
            schema={chargeSchema}
            onSubmit={async ({ reason, ...amounts }) =>
              open(await accept({ id }, { quote: { lines: toLines(amounts), note: reason } }))
            }
          />
        ) : (
          <ActionForm
            label="Accept"
            title={`Take this job for ${formatRupees(earnings)}?`}
            body="The customer is told that you are coming."
            confirmLabel="Take the job"
            doneMessage="The job is yours"
            disabled={isGone}
            schema={z.object({})}
            onSubmit={async () => open(await accept({ id }, {}))}
          />
        )}
      </div>
    </article>
  )
}
