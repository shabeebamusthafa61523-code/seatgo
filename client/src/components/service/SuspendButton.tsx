import { ActionForm } from '@/components/service/ActionForm'
import { REASON, reasonSchema } from '@/lib/serviceSchemas'

interface SuspendButtonProps {
  service: string
  isSuspended: boolean
  onChange: (input: { isSuspended: true; reason: string } | { isSuspended: false }) => Promise<unknown>
}

/** Suspends from one service only. The account keeps working for the others. */
export function SuspendButton({ service, isSuspended, onChange }: SuspendButtonProps) {
  return isSuspended ? (
    <ActionForm
      className="w-full"
      label="Lift the suspension"
      title="Let them work again?"
      body={`They can offer ${service} again.`}
      confirmLabel="Lift the suspension"
      doneMessage="Suspension lifted"
      onSubmit={() => onChange({ isSuspended: false })}
    />
  ) : (
    <ActionForm
      variant="danger"
      className="w-full"
      label={`Suspend from ${service}`}
      title={`Suspend from ${service}?`}
      body="They get no new work here. Rides and other services are not affected."
      confirmLabel="Suspend"
      doneMessage="Suspended"
      fields={REASON}
      schema={reasonSchema}
      onSubmit={({ reason }) => onChange({ isSuspended: true, reason })}
    />
  )
}
