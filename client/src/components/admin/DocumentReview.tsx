import { useState } from 'react'
import { DocumentBadge } from '@/components/admin/badges'
import { OpenFileButton } from '@/components/admin/OpenFileButton'
import { ReasonSheet } from '@/components/admin/ReasonSheet'
import { Button } from '@/components/ui/Button'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { useReviewDocument } from '@/hooks/useAdmin'
import { formatFullDate, toTimestamp } from '@/lib/date'
import { getDocumentDownloadUrl } from '@/services/admin.service'
import { useUiStore } from '@/stores/ui.store'
import type { DriverDocument } from '@/types/admin'

const KINDS: Record<DriverDocument['kind'], string> = {
  driving_licence: 'Driving licence',
  vehicle_registration: 'Vehicle registration',
  insurance: 'Insurance',
  permit: 'Permit',
}

const formatDate = (iso: string) => formatFullDate(toTimestamp(iso, 0))

/** One paper of a taxi or goods driver, with the decision on it. */
export function DocumentReview({ document }: { document: DriverDocument }) {
  const [isRejecting, setIsRejecting] = useState(false)
  const showToast = useUiStore((state) => state.showToast)
  const { mutate, isPending, error, reset } = useReviewDocument()
  const { id, kind, documentNumber, expiresOn, status, rejectionReason, reviewedAt } = document

  const decide = (reason?: string) =>
    mutate(
      { id, reason },
      {
        onSuccess: () => {
          setIsRejecting(false)
          showToast(reason === undefined ? 'Document approved' : 'Document rejected')
        },
      },
    )

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold">{KINDS[kind]}</p>
          {documentNumber && <p className="text-sm font-semibold">{documentNumber}</p>}
          <p className="text-sm text-muted">
            Sent {formatFullDate(document.submittedAt)}
            {expiresOn && `, valid until ${formatDate(expiresOn)}`}
            {reviewedAt && `, checked ${formatFullDate(reviewedAt)}`}
          </p>
          {rejectionReason && <p className="mt-1 text-sm">{rejectionReason}</p>}
        </div>
        <DocumentBadge status={status} />
      </div>
      <OpenFileButton
        label="Open document"
        getUrl={async () => (await getDocumentDownloadUrl(id)).url}
      />
      {status === 'pending' && (
        <>
          <FieldMessage error={isRejecting ? undefined : error?.message} />
          <div className="mt-2 grid grid-cols-2 gap-3">
            <Button
              variant="danger"
              disabled={isPending}
              onClick={() => {
                reset()
                setIsRejecting(true)
              }}
            >
              Reject
            </Button>
            <Button loading={isPending && !isRejecting} onClick={() => decide()}>
              Approve
            </Button>
          </div>
        </>
      )}
      <ReasonSheet
        open={isRejecting}
        title={`Reject this ${KINDS[kind].toLowerCase()}?`}
        body="The driver will see your reason and can send a new document."
        confirmLabel="Reject"
        loading={isPending}
        error={error}
        onConfirm={decide}
        onClose={() => setIsRejecting(false)}
      />
    </>
  )
}
