import { useId, useRef, useState } from 'react'
import { FileUp } from 'lucide-react'
import { OpenFileButton } from '@/components/admin/OpenFileButton'
import { Badge, type Tone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { formatFullDate, today, toTimestamp } from '@/lib/date'
import { uploadFile, type UploadPurpose } from '@/services/upload.service'
import { useUiStore } from '@/stores/ui.store'
import type { DocumentInput, DocumentRequirement, ServiceDocument } from '@/types/service'

type State = ServiceDocument['status'] | 'missing' | 'optional' | 'expired'

const STATES: Record<State, { label: string; tone: Tone }> = {
  missing: { label: 'Needed', tone: 'red' },
  optional: { label: 'Not added', tone: 'grey' },
  pending: { label: 'Being checked', tone: 'amber' },
  approved: { label: 'Approved', tone: 'green' },
  rejected: { label: 'Not accepted', tone: 'red' },
  expired: { label: 'Expired', tone: 'red' },
}

interface DocumentListProps {
  /** From the API, so that nothing is asked for that is not needed. */
  requirements: DocumentRequirement[]
  /** Newest first. */
  documents: ServiceDocument[]
  purpose: UploadPurpose
  onSubmit: (input: DocumentInput) => Promise<unknown>
  getUrl: (documentId: string) => Promise<string>
}

/** Every paper that is asked for: its state, a private link and a way to send a new one. */
export function DocumentList({ requirements, documents, ...actions }: DocumentListProps) {
  if (requirements.length === 0) {
    return <p className="text-sm text-muted">No documents are needed right now.</p>
  }
  return (
    <ul className="divide-y divide-line">
      {requirements.map((requirement) => (
        <DocumentItem
          key={requirement.kind}
          requirement={requirement}
          document={documents.find(({ kind }) => kind === requirement.kind)}
          {...actions}
        />
      ))}
    </ul>
  )
}

interface DocumentItemProps extends Pick<DocumentListProps, 'purpose' | 'onSubmit' | 'getUrl'> {
  requirement: DocumentRequirement
  document?: ServiceDocument
}

function DocumentItem({ requirement, document, purpose, onSubmit, getUrl }: DocumentItemProps) {
  const { kind, label, description, isRequired, needsExpiry } = requirement
  const dateId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const showToast = useUiStore((state) => state.showToast)
  const [expiresOn, setExpiresOn] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string>()
  const isExpired = Boolean(document?.expiresOn && document.expiresOn < today())
  const state: State = !document
    ? isRequired
      ? 'missing'
      : 'optional'
    : isExpired
      ? 'expired'
      : document.status

  function choose() {
    if (needsExpiry && !expiresOn) return setError('Enter when it ends, then upload it')
    if (expiresOn && expiresOn < today()) return setError('This document has expired')
    setError(undefined)
    inputRef.current?.click()
  }

  async function upload(file: File | undefined) {
    if (!file) return
    setIsUploading(true)
    try {
      const { id } = await uploadFile(file, purpose)
      await onSubmit({ kind, fileId: id, ...(expiresOn && { expiresOn }) })
      setExpiresOn('')
      showToast(`${label} sent`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not upload this document')
    } finally {
      setIsUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex min-h-8 items-start justify-between gap-3">
        <h3 className="font-bold">{label}</h3>
        <Badge tone={STATES[state].tone}>{STATES[state].label}</Badge>
      </div>
      {description && <p className="text-sm text-muted">{description}</p>}
      {document?.expiresOn && (
        <p className="text-sm text-muted">
          {isExpired ? 'Ended' : 'Valid until'} {formatFullDate(toTimestamp(document.expiresOn, 0))}
        </p>
      )}
      {document?.rejectionReason && (
        <p className="mt-1 text-sm font-semibold text-danger">{document.rejectionReason}</p>
      )}
      {needsExpiry && (
        <div className="mt-2">
          <label htmlFor={dateId} className="mb-1.5 block text-sm text-muted">
            {document ? 'New document valid until' : 'Valid until'}
          </label>
          <input
            id={dateId}
            type="date"
            min={today()}
            value={expiresOn}
            onChange={(event) => setExpiresOn(event.target.value)}
            className="min-h-12 w-full rounded-xl border border-line bg-canvas px-4 text-base outline-none focus:border-primary"
          />
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        aria-label={`${label} file`}
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="hidden"
        onChange={(event) => void upload(event.target.files?.[0])}
      />
      <div className="mt-2 flex flex-wrap items-center gap-x-4">
        <Button
          variant="secondary"
          loading={isUploading}
          aria-label={`${document ? 'Replace' : 'Upload'} ${label}`}
          onClick={choose}
        >
          {!isUploading && <FileUp className="size-4" aria-hidden />}
          {document ? 'Send again' : 'Upload'}
        </Button>
        {document && <OpenFileButton label="Open" getUrl={() => getUrl(document.id)} />}
      </div>
      <FieldMessage error={error} />
    </li>
  )
}
