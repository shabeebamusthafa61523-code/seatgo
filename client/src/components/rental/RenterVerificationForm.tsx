import { z } from 'zod'
import { ActionForm } from '@/components/service/ActionForm'
import { ReviewBadge } from '@/components/service/badges'
import { DocumentList } from '@/components/service/DocumentList'
import { SchemaForm, type FormField } from '@/components/service/SchemaForm'
import { Card } from '@/components/ui/Card'
import { useServiceAction } from '@/hooks/useService'
import { isoDate, requiredText } from '@/lib/serviceSchemas'
import { callEndpoint } from '@/services/contract'
import { renterApi } from '@/services/rental.api'
import { useUiStore } from '@/stores/ui.store'
import type { IdentityField, RenterVerification } from '@/types/rental'

const FIELDS: Record<IdentityField, FormField> = {
  fullName: { name: 'fullName', label: 'Name as on your document', maxLength: 80 },
  dateOfBirth: { name: 'dateOfBirth', label: 'Date of birth', type: 'date' },
  address: { name: 'address', label: 'Address', type: 'textarea', maxLength: 300 },
}
const RULES: Record<IdentityField, z.ZodType<string>> = {
  fullName: requiredText('Enter your name', 80),
  dateOfBirth: isoDate('Enter your date of birth').refine((value) => Date.parse(value) < Date.now(), 'Enter your date of birth'),
  address: requiredText('Enter your address', 300, 5),
}
const TEXT: Record<RenterVerification['status'], string> = {
  unverified: 'Send what is listed below, then ask for checking.',
  pending: 'SeatGo is checking what you sent.',
  verified: 'You are verified. Nothing more is needed.',
  rejected: 'Correct what is named below and send it again.',
}

/** Asks only for what the API lists. */
export function RenterVerificationForm({ verification }: { verification: RenterVerification }) {
  const { status, rejectionReason, identityFields, identity, requirements, documents } = verification
  const showToast = useUiStore((state) => state.showToast)
  const save = useServiceAction(renterApi.saveIdentity)
  const addDocument = useServiceAction(renterApi.addDocument)
  const submit = useServiceAction(renterApi.submitVerification)
  const needsAnswer = status === 'unverified' || status === 'rejected'
  const isMissing =
    identityFields.some((field) => !identity[field]) ||
    requirements.some(
      ({ kind, isRequired }) => isRequired && !documents.some((item) => item.kind === kind && item.status !== 'rejected'),
    )
  const schema = z.object(Object.fromEntries(identityFields.map((field) => [field, RULES[field]])))

  return (
    <div className="space-y-4">
      <Card title="Your verification" action={<ReviewBadge status={status} />}>
        <p>{TEXT[status]}</p>
        {rejectionReason && <p className="mt-2 font-semibold text-danger">{rejectionReason}</p>}
        <p className="mt-2 text-sm text-muted">Your documents are private. Only SeatGo staff can open them.</p>
      </Card>
      {status !== 'verified' && identityFields.length > 0 && (
        <Card title="Your details">
          <SchemaForm
            fields={identityFields.map((field) => FIELDS[field])}
            schema={schema}
            defaults={identity}
            submitLabel="Save details"
            onSubmit={async (values) => {
              await save(undefined, values)
              showToast('Details saved')
            }}
          />
        </Card>
      )}
      <Card title="Documents">
        <DocumentList
          requirements={requirements}
          documents={documents}
          purpose="rental_document"
          onSubmit={(input) => addDocument(undefined, input)}
          getUrl={async (id) => (await callEndpoint(renterApi.documentUrl, { id })).url}
        />
      </Card>
      {needsAnswer && (
        <ActionForm
          className="w-full"
          label="Ask SeatGo to check"
          title="Send for checking?"
          confirmLabel="Send"
          doneMessage="Sent for checking"
          disabled={isMissing}
          onSubmit={() => submit()}
        />
      )}
    </div>
  )
}
