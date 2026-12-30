import { Circle, CircleCheck } from 'lucide-react'
import { VerificationBadge } from '@/components/driver/VerificationBadge'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { useRequestGoodsVerification } from '@/hooks/useGoods'
import { getGoodsSteps } from '@/lib/goods'
import { useUiStore } from '@/stores/ui.store'
import type { VerificationStatus } from '@/types/driver'
import type { GoodsDocument, GoodsProvider, GoodsVehicle } from '@/types/goods'

const EXPLANATION: Record<VerificationStatus, string> = {
  unverified: 'Complete every step, then ask SeatGo to check your details. This is separate from your taxi verification.',
  pending: 'SeatGo is checking your papers and vehicle. You can still make changes.',
  verified: 'SeatGo has checked your papers. You can take goods jobs with an approved vehicle.',
  rejected: 'SeatGo could not approve your details. Correct them and ask again.',
}

interface GoodsVerificationCardProps {
  provider: GoodsProvider
  vehicles: GoodsVehicle[]
  documents: GoodsDocument[]
}

/** Where the check stands, and what is still missing for it. */
export function GoodsVerificationCard({ provider, vehicles, documents }: GoodsVerificationCardProps) {
  const { verificationStatus: status, verificationNote, isSuspended, suspensionReason } = provider
  const showToast = useUiStore((state) => state.showToast)
  const { mutate, isPending, error } = useRequestGoodsVerification()
  const steps = getGoodsSteps(provider, vehicles, documents)
  const isReady = steps.every(({ done }) => done)
  const canAsk = !isSuspended && (status === 'unverified' || status === 'rejected')

  return (
    <Card
      title="Goods verification"
      action={isSuspended ? <Badge tone="red">Suspended</Badge> : <VerificationBadge status={status} />}
    >
      {isSuspended && (
        <p role="alert" className="mb-4 rounded-xl bg-danger-soft p-3 text-sm font-semibold text-danger">
          SeatGo has suspended your goods transport account
          {suspensionReason ? `: ${suspensionReason}` : '.'}
        </p>
      )}
      <ul className="grid gap-x-3 gap-y-2.5 sm:grid-cols-2">
        {steps.map(({ label, done }) => (
          <li key={label} className="flex items-start gap-2 text-sm">
            {done ? (
              <CircleCheck className="size-5 shrink-0 text-primary" aria-hidden />
            ) : (
              <Circle className="size-5 shrink-0 text-[#a9b8b0]" aria-hidden />
            )}
            <span>
              <span className="block font-semibold">{label}</span>
              <span className="text-muted">{done ? 'Added' : 'Needed'}</span>
            </span>
          </li>
        ))}
      </ul>
      {!isSuspended && <p className="mt-4 text-sm text-muted">{EXPLANATION[status]}</p>}
      {verificationNote && (
        <p className="mt-3 rounded-xl bg-accent-soft p-3 text-sm font-semibold text-accent-ink">
          {verificationNote}
        </p>
      )}
      {canAsk && (
        <>
          <Button
            className="mt-4 w-full"
            loading={isPending}
            disabled={!isReady}
            onClick={() => mutate(undefined, { onSuccess: () => showToast('Verification requested') })}
          >
            Request verification
          </Button>
          <FieldMessage
            hint={isReady ? undefined : 'Available once every step above is done'}
            error={error?.message}
          />
        </>
      )}
    </Card>
  )
}
