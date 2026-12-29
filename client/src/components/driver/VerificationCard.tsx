import { useRef, useState } from 'react'
import { Circle, CircleCheck, ExternalLink, FileUp } from 'lucide-react'
import { VerificationBadge } from '@/components/driver/VerificationBadge'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FieldMessage } from '@/components/ui/FieldMessage'
import {
  useDriverDocuments,
  useRequestVerification,
  useSubmitDocument,
} from '@/hooks/useDriver'
import { getProfileSteps } from '@/lib/driverRide'
import { getDocumentDownloadUrl } from '@/services/driver.service'
import { uploadFile, type UploadPurpose } from '@/services/upload.service'
import { useUiStore } from '@/stores/ui.store'
import type {
  DriverDocumentRecord,
  DriverProfile,
  DriverVehicle,
  VerificationStatus,
} from '@/types/driver'

interface VerificationCardProps {
  profile: DriverProfile
  vehicles: DriverVehicle[]
}

const EXPLANATION: Record<VerificationStatus, string> = {
  unverified:
    'Upload your driving licence and vehicle registration documents, then ask SeatGo to verify your account.',
  pending: 'SeatGo is checking your papers. You will get a notification with the answer.',
  verified: 'SeatGo has checked your papers. You can post rides with an approved vehicle.',
  rejected: 'SeatGo could not approve your papers. Upload updated documents and try again.',
}

const DOC_OPTIONS: Array<{ kind: 'driving_licence' | 'vehicle_registration' | 'insurance'; label: string }> = [
  { kind: 'driving_licence', label: 'Driving licence' },
  { kind: 'vehicle_registration', label: 'Vehicle RC' },
  { kind: 'insurance', label: 'Insurance' },
]

const DOC_LABELS: Record<DriverDocumentRecord['kind'], string> = {
  driving_licence: 'Driving licence',
  vehicle_registration: 'Vehicle RC',
  insurance: 'Insurance',
  permit: 'Permit',
}

/** The state of the check, which details are filled in, and private document uploads. */
export function VerificationCard({ profile, vehicles }: VerificationCardProps) {
  const showToast = useUiStore((state) => state.showToast)
  const documents = useDriverDocuments()
  const submitDocument = useSubmitDocument()
  const requestVerification = useRequestVerification()
  const fileRef = useRef<HTMLInputElement>(null)
  const [selectedKind, setSelectedKind] = useState<'driving_licence' | 'vehicle_registration' | 'insurance'>('driving_licence')
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(vehicles[0]?.id ?? '')
  const [expiresOn, setExpiresOn] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [openingId, setOpeningId] = useState<string>()

  const needsVehicle = selectedKind !== 'driving_licence'
  const effectiveVehicleId = selectedVehicleId || vehicles[0]?.id || ''

  async function onUpload(file: File | undefined) {
    if (!file) return
    if (needsVehicle && !effectiveVehicleId) {
      showToast('Add a vehicle before uploading its documents')
      return
    }
    setIsUploading(true)
    try {
      const purpose: UploadPurpose = selectedKind
      const uploaded = await uploadFile(file, purpose, needsVehicle ? effectiveVehicleId : undefined)
      await submitDocument.mutateAsync({
        kind: selectedKind,
        fileId: uploaded.id,
        ...(needsVehicle ? { vehicleId: effectiveVehicleId } : {}),
        ...(needsVehicle && expiresOn ? { expiresOn } : {}),
      })
      setExpiresOn('')
      showToast(`${DOC_LABELS[selectedKind]} uploaded`)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not upload document')
    } finally {
      setIsUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function openDocument(id: string) {
    setOpeningId(id)
    const tab = window.open('', '_blank', 'noopener,noreferrer')
    try {
      const { url } = await getDocumentDownloadUrl(id)
      if (tab) tab.location.href = url
      else window.open(url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      tab?.close()
      showToast(err instanceof Error ? err.message : 'Could not open document')
    } finally {
      setOpeningId(undefined)
    }
  }

  const canRequest =
    profile.verificationStatus !== 'verified' && profile.verificationStatus !== 'pending'

  return (
    <Card title="Verification" action={<VerificationBadge status={profile.verificationStatus} />}>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-2.5">
        {getProfileSteps(profile, vehicles).map(({ label, done }) => (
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
      <p className="mt-4 text-sm text-muted">{EXPLANATION[profile.verificationStatus]}</p>
      {profile.verificationNote && (
        <p className="mt-3 rounded-xl bg-accent-soft p-3 text-sm font-semibold text-accent-ink">
          {profile.verificationNote}
        </p>
      )}

      <div className="mt-4 border-t border-line pt-4">
        <p className="text-sm font-bold">Upload private document</p>
        <p className="mt-0.5 text-xs text-muted">
          JPEG, PNG, WebP or PDF up to 10 MB. Stored privately and viewed via temporary links.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {DOC_OPTIONS.map(({ kind, label }) => (
            <button
              key={kind}
              type="button"
              onClick={() => setSelectedKind(kind)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                selectedKind === kind
                  ? 'bg-primary text-white'
                  : 'bg-surface text-ink hover:bg-line/50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {needsVehicle && vehicles.length > 0 && (
          <select
            aria-label="Vehicle for document"
            value={effectiveVehicleId}
            onChange={(event) => setSelectedVehicleId(event.target.value)}
            className="mt-3 h-11 w-full rounded-xl border border-line bg-white px-3 text-sm"
          >
            {vehicles.map((vehicle) => (
              <option key={vehicle.id} value={vehicle.id}>
                {vehicle.model} ({vehicle.registration})
              </option>
            ))}
          </select>
        )}
        {needsVehicle && (
          <label className="mt-3 block text-xs font-semibold text-muted">
            Expiry date (optional)
            <input
              type="date"
              value={expiresOn}
              onChange={(event) => setExpiresOn(event.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink"
            />
          </label>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          className="hidden"
          onChange={(event) => void onUpload(event.target.files?.[0])}
        />
        <Button
          type="button"
          variant="secondary"
          loading={isUploading || submitDocument.isPending}
          className="mt-3 w-full"
          onClick={() => fileRef.current?.click()}
        >
          <FileUp className="size-4" aria-hidden />
          Upload {DOC_LABELS[selectedKind]}
        </Button>
        <FieldMessage error={submitDocument.error?.message} />
      </div>

      {documents.data && documents.data.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-t border-line">
          {documents.data.map((doc) => (
            <li key={doc.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="font-semibold">{DOC_LABELS[doc.kind]}</p>
                {doc.rejectionReason && (
                  <p className="truncate text-xs text-danger">{doc.rejectionReason}</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Badge
                  tone={
                    doc.status === 'approved'
                      ? 'green'
                      : doc.status === 'rejected'
                        ? 'red'
                        : 'amber'
                  }
                >
                  {doc.status}
                </Badge>
                <button
                  type="button"
                  disabled={openingId === doc.id}
                  onClick={() => void openDocument(doc.id)}
                  className="inline-flex size-8 items-center justify-center rounded-lg text-primary-dark hover:bg-surface disabled:opacity-50"
                  aria-label={`View ${DOC_LABELS[doc.kind]}`}
                >
                  <ExternalLink className="size-4" aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {canRequest && (
        <div className="mt-4">
          <Button
            type="button"
            loading={requestVerification.isPending}
            className="w-full"
            onClick={() =>
              requestVerification.mutate(undefined, {
                onSuccess: () => showToast('Verification requested'),
              })
            }
          >
            Request verification
          </Button>
          <FieldMessage error={requestVerification.error?.message} />
        </div>
      )}
    </Card>
  )
}
