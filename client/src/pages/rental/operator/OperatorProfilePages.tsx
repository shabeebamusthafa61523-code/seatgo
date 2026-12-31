import { useNavigate } from 'react-router-dom'
import { ActionForm } from '@/components/service/ActionForm'
import { ReviewBadge } from '@/components/service/badges'
import { DocumentList } from '@/components/service/DocumentList'
import { QueryStates } from '@/components/service/QueryStates'
import { SchemaForm } from '@/components/service/SchemaForm'
import { VerificationHistory } from '@/components/service/VerificationHistory'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { OPERATOR_FIELDS, operatorSchema } from '@/lib/rentalSchemas'
import { OperatorGate } from '@/pages/rental/operator/OperatorGate'
import { callEndpoint } from '@/services/contract'
import { operatorApi } from '@/services/rental.api'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import type { OperatorInput, RentalOperator } from '@/types/rental'

const TEXT: Record<RentalOperator['status'], string> = {
  unverified: 'Send your documents, then ask SeatGo to check them.',
  pending: 'SeatGo is checking your details.',
  verified: 'You are verified. Customers can see your approved vehicles.',
  rejected: 'Correct what is named below, then ask again.',
}

export function OperatorRegisterPage() {
  const register = useServiceAction(operatorApi.register)
  return (
    <PageContainer>
      <PageHeader title="Register as an operator" backTo="/rental/operator" />
      <ProfileForm submitLabel="Register" done="Registered. Next, send your documents" onSave={(input) => register(undefined, input)} />
    </PageContainer>
  )
}

export function OperatorProfilePage() {
  const query = useServiceQuery(operatorApi.profile)
  const update = useServiceAction(operatorApi.updateProfile)
  return (
    <PageContainer>
      <PageHeader title="Operator profile" backTo="/rental/operator" />
      <QueryStates query={query}>
        {(operator) => (
          <ProfileForm operator={operator} submitLabel="Save changes" done="Profile saved" onSave={(input) => update(undefined, input)} />
        )}
      </QueryStates>
    </PageContainer>
  )
}

interface ProfileFormProps {
  operator?: RentalOperator
  submitLabel: string
  done: string
  onSave: (input: OperatorInput) => Promise<unknown>
}

function ProfileForm({ operator, submitLabel, done, onSave }: ProfileFormProps) {
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const showToast = useUiStore((state) => state.showToast)
  return (
    <Card>
      <SchemaForm
        fields={OPERATOR_FIELDS}
        schema={operatorSchema}
        defaults={operator ? { ...operator, areas: operator.areas.join(', ') } : { contactName: user?.name, phone: user?.phone }}
        submitLabel={submitLabel}
        onSubmit={async (values) => {
          await onSave(values)
          showToast(done)
          void navigate('/rental/operator/verification')
        }}
      />
    </Card>
  )
}

export const OperatorVerificationPage = () => (
  <OperatorGate>{(operator) => <Verification operator={operator} />}</OperatorGate>
)

function Verification({ operator }: { operator: RentalOperator }) {
  const { status, rejectionReason, documents, requiredDocuments, history } = operator
  const addDocument = useServiceAction(operatorApi.addDocument)
  const request = useServiceAction(operatorApi.requestVerification)
  const missing = requiredDocuments.filter(
    ({ kind, isRequired }) => isRequired && !documents.some((item) => item.kind === kind && item.status !== 'rejected'),
  )
  return (
    <div className="space-y-4">
      <PageHeader title="Verification" backTo="/rental/operator" action={<ReviewBadge status={status} />} />
      <Card title="Registration">
        <p>{TEXT[status]}</p>
        {rejectionReason && <p className="mt-2 font-semibold text-danger">{rejectionReason}</p>}
        {(status === 'unverified' || status === 'rejected') && (
          <ActionForm
            className="mt-4 w-full"
            label="Ask SeatGo to check"
            title="Send for checking?"
            confirmLabel="Send"
            doneMessage="Sent for checking"
            disabled={missing.length > 0}
            onSubmit={() => request()}
          />
        )}
        {missing.length > 0 && (
          <p className="mt-2 text-sm text-muted">Still needed: {missing.map(({ label }) => label).join(', ')}</p>
        )}
      </Card>
      <Card title="Licences and documents">
        <DocumentList
          requirements={requiredDocuments}
          documents={documents}
          purpose="rental_document"
          onSubmit={(input) => addDocument(undefined, input)}
          getUrl={async (id) => (await callEndpoint(operatorApi.documentUrl, { id })).url}
        />
      </Card>
      <Card title="History">
        <VerificationHistory items={history} />
      </Card>
    </div>
  )
}
