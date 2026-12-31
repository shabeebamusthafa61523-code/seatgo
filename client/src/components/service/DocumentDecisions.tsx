import { OpenFileButton } from '@/components/admin/OpenFileButton'
import { ActionForm } from '@/components/service/ActionForm'
import { ItemBadge } from '@/components/service/badges'
import { formatFullDate, today, toTimestamp } from '@/lib/date'
import { REASON, reasonSchema } from '@/lib/serviceSchemas'
import type { DocumentRequirement, ServiceDocument } from '@/types/service'

export type Decision = { status: 'approved' } | { status: 'rejected'; reason: string }

interface DocumentDecisionsProps {
  documents: ServiceDocument[]
  requirements?: DocumentRequirement[]
  onDecide: (documentId: string, decision: Decision) => Promise<unknown>
  getUrl: (documentId: string) => Promise<string>
}

/** Papers for an admin to check. */
export function DocumentDecisions({ documents, requirements = [], onDecide, getUrl }: DocumentDecisionsProps) {
  if (documents.length === 0) return <p className="text-sm text-muted">No documents sent.</p>
  return (
    <ul className="divide-y divide-line">
      {documents.map(({ id, kind, status, expiresOn, submittedAt, rejectionReason }) => {
        const label = requirements.find((item) => item.kind === kind)?.label ?? kind.replaceAll('_', ' ')
        return (
          <li key={id} className="py-4 first:pt-0 last:pb-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-bold first-letter:uppercase">{label}</h3>
                <p className="text-sm text-muted">
                  Sent {formatFullDate(submittedAt)}
                  {expiresOn && `, valid until ${formatFullDate(toTimestamp(expiresOn, 0))}`}
                </p>
                {expiresOn && expiresOn < today() && (
                  <p className="text-sm font-semibold text-danger">This document has expired</p>
                )}
                {rejectionReason && <p className="mt-1 text-sm">{rejectionReason}</p>}
              </div>
              <ItemBadge status={status} />
            </div>
            <OpenFileButton label={`Open ${label.toLowerCase()}`} getUrl={() => getUrl(id)} />
            {status === 'pending' && (
              <div className="mt-2 grid grid-cols-2 gap-3">
                <ActionForm
                  variant="danger"
                  label="Reject"
                  title={`Reject ${label.toLowerCase()}?`}
                  body="They will see your reason and can send it again."
                  confirmLabel="Reject"
                  doneMessage="Document rejected"
                  fields={REASON}
                  schema={reasonSchema}
                  onSubmit={({ reason }) => onDecide(id, { status: 'rejected', reason })}
                />
                <ActionForm
                  label="Approve"
                  title={`Approve ${label.toLowerCase()}?`}
                  body="Check the name, number and dates first."
                  confirmLabel="Approve"
                  doneMessage="Document approved"
                  onSubmit={() => onDecide(id, { status: 'approved' })}
                />
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
