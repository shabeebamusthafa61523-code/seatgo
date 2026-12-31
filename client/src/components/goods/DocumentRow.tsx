import { useId, useRef, useState } from 'react'
import { ExternalLink, FileUp } from 'lucide-react'
import { Badge, type Tone } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { formatDay, today } from '@/lib/date'
import { getFieldErrors } from '@/lib/formErrors'
import { getDocumentDownloadUrl } from '@/services/driver.service'
import { useUiStore } from '@/stores/ui.store'
import type { GoodsDocument } from '@/types/goods'

const STATUS: Record<GoodsDocument['status'], { label: string; tone: Tone }> = {
  pending: { label: 'Being checked', tone: 'amber' },
  approved: { label: 'Approved', tone: 'green' },
  rejected: { label: 'Not accepted', tone: 'red' },
}

interface DocumentRowProps {
  label: string
  document?: GoodsDocument
  /** Whether to ask when the paper runs out. */
  expiry?: 'required' | 'optional'
  isOptional?: boolean
  onUpload: (file: File, expiresOn?: string) => Promise<unknown>
}

/** One paper: its state, a private link to it, and a way to send a new one. */
export function DocumentRow({ label, document, expiry, isOptional = false, onUpload }: DocumentRowProps) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const showToast = useUiStore((state) => state.showToast)
  const [expiresOn, setExpiresOn] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string>()

  function choose() {
    if (expiry === 'required' && !expiresOn) {
      setError('Enter when it ends, then upload it')
      return
    }
    if (expiresOn && expiresOn < today()) {
      setError('This document has expired')
      return
    }
    setError(undefined)
    inputRef.current?.click()
  }

  async function upload(file: File | undefined) {
    if (!file) return
    setIsUploading(true)
    setError(undefined)
    try {
      await onUpload(file, expiresOn || undefined)
      setExpiresOn('')
      showToast(`${label} uploaded`)
    } catch (cause) {
      // The reason for one field says more than the message for the whole request.
      const [reason] = cause instanceof Error ? Object.values(getFieldErrors(cause)) : []
      setError(reason ?? (cause instanceof Error ? cause.message : 'Could not upload this document'))
    } finally {
      setIsUploading(false)
      // Lets the same file be chosen again.
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  async function view() {
    if (!document) return
    // Opened before the request, or the browser would block it as a pop-up.
    const tab = window.open('about:blank', '_blank')
    if (tab) tab.opener = null
    try {
      const { url } = await getDocumentDownloadUrl(document.id)
      if (tab) tab.location.href = url
      else setError('Allow pop-ups to view documents')
    } catch (cause) {
      tab?.close()
      setError(cause instanceof Error ? cause.message : 'Could not open this document')
    }
  }

  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex min-h-8 items-center justify-between gap-3">
        <h3 className="text-sm font-bold">
          {label}
          {isOptional && <span className="font-normal text-muted"> (optional)</span>}
        </h3>
        {document ? (
          <Badge tone={STATUS[document.status].tone}>{STATUS[document.status].label}</Badge>
        ) : (
          <Badge tone="grey">{isOptional ? 'Not added' : 'Needed'}</Badge>
        )}
      </div>
      {document?.expiresOn && (
        <p className="text-sm text-muted">
          Valid until {formatDay(document.expiresOn)} {document.expiresOn.slice(0, 4)}
        </p>
      )}
      {document?.rejectionReason && (
        <p className="mt-1 text-sm font-semibold text-danger">{document.rejectionReason}</p>
      )}
      {expiry && (
        <div className="mt-2.5">
          <label htmlFor={id} className="mb-1.5 block text-sm text-muted">
            {document ? 'New document valid until' : 'Valid until'}
            {expiry === 'optional' && ' (optional)'}
          </label>
          <input
            id={id}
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
      <div className="mt-2.5 flex gap-2">
        <Button
          variant="secondary"
          className="flex-1"
          loading={isUploading}
          aria-label={`${document ? 'Replace' : 'Upload'} ${label}`}
          onClick={choose}
        >
          {!isUploading && <FileUp className="size-4" aria-hidden />}
          {document ? 'Replace' : 'Upload'}
        </Button>
        {document && (
          <Button variant="secondary" aria-label={`View ${label}`} onClick={() => void view()}>
            <ExternalLink className="size-4" aria-hidden />
            View
          </Button>
        )}
      </div>
      <FieldMessage error={error} />
    </li>
  )
}
