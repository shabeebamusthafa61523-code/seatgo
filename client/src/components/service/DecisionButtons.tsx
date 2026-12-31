import { ActionForm } from '@/components/service/ActionForm'
import { REASON, reasonSchema } from '@/lib/serviceSchemas'

interface DecisionButtonsProps {
  /** What is decided on, inside a sentence. */
  subject: string
  approveLabel?: string
  canApprove?: boolean
  canReject?: boolean
  onApprove: () => Promise<unknown>
  onReject: (reason: string) => Promise<unknown>
}

/** Approve, or reject with a reason that the other person sees. */
export function DecisionButtons({
  subject,
  approveLabel = 'Approve',
  canApprove = true,
  canReject = true,
  onApprove,
  onReject,
}: DecisionButtonsProps) {
  return (
    <div className="mt-3 flex flex-wrap gap-3">
      {canReject && (
        <ActionForm
          variant="danger"
          className="flex-1"
          label={`Reject ${subject}`}
          title={`Reject ${subject}?`}
          body="They will see your reason."
          confirmLabel="Reject"
          doneMessage="Rejected"
          fields={REASON}
          schema={reasonSchema}
          onSubmit={({ reason }) => onReject(reason)}
        />
      )}
      {canApprove && (
        <ActionForm
          className="flex-1"
          label={`${approveLabel} ${subject}`}
          title={`${approveLabel} ${subject}?`}
          confirmLabel={approveLabel}
          doneMessage="Saved"
          onSubmit={onApprove}
        />
      )}
    </div>
  )
}
