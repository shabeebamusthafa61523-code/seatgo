import { z } from 'zod'
import { ActionForm } from '@/components/service/ActionForm'
import { ReviewBadge } from '@/components/service/badges'
import { DocumentList } from '@/components/service/DocumentList'
import { QueryStates } from '@/components/service/QueryStates'
import { SchemaForm } from '@/components/service/SchemaForm'
import { VerificationHistory } from '@/components/service/VerificationHistory'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { isHeld } from '@/lib/assistance'
import { ProviderGate } from '@/pages/assistance/provider/ProviderGate'
import { providerApi } from '@/services/assistance.api'
import { callEndpoint } from '@/services/contract'
import { useUiStore } from '@/stores/ui.store'
import type { AssistanceProvider } from '@/types/assistance'

const skillsSchema = z.object({ skills: z.array(z.string()).min(1, 'Choose at least one skill') })

const STATUS_TEXT: Record<AssistanceProvider['status'], string> = {
  unverified: 'Choose your skills and send your documents. Then ask SeatGo to check them.',
  pending: 'SeatGo is checking your details.',
  verified: 'You can take jobs for every skill that is verified.',
  rejected: 'Correct what is named below, then ask again.',
}

export const ProviderVerificationPage = () => (
  <ProviderGate>{(provider) => <Verification provider={provider} />}</ProviderGate>
)

function Verification({ provider }: { provider: AssistanceProvider }) {
  const { status, skills, documents, requiredDocuments, history, rejectionReason } = provider
  const showToast = useUiStore((state) => state.showToast)
  const available = useServiceQuery(providerApi.skills)
  const setSkills = useServiceAction(providerApi.setSkills)
  const addDocument = useServiceAction(providerApi.addDocument)
  const request = useServiceAction(providerApi.requestVerification)
  const missing = requiredDocuments.filter(
    ({ kind, isRequired }) => isRequired && !documents.some((item) => item.kind === kind && item.status !== 'rejected'),
  )
  const canAsk =
    status === 'unverified' ||
    status === 'rejected' ||
    skills.some((skill) => skill.status === 'unverified' || skill.status === 'rejected')

  return (
    <div className="space-y-4">
      <PageHeader title="Verification" backTo="/assistance/provider" action={<ReviewBadge status={status} />} />
      <Card title="Registration">
        <p>{STATUS_TEXT[status]}</p>
        {rejectionReason && <p className="mt-2 font-semibold text-danger">{rejectionReason}</p>}
        {canAsk && (
          <>
            <ActionForm
              className="mt-4 w-full"
              label="Ask SeatGo to check"
              title="Send for checking?"
              body="Our staff look at your profile, skills and documents."
              confirmLabel="Send"
              doneMessage="Sent for checking"
              disabled={missing.length > 0 || skills.length === 0}
              onSubmit={() => request()}
            />
            {(missing.length > 0 || skills.length === 0) && (
              <p className="mt-2 text-sm text-muted">
                Still needed: {[...(skills.length === 0 ? ['a skill'] : []), ...missing.map(({ label }) => label)].join(', ')}
              </p>
            )}
          </>
        )}
      </Card>
      <Card title="Skills">
        {skills.length > 0 && (
          <ul className="mb-4 divide-y divide-line">
            {skills.map(({ key, name, status: skillStatus, rejectionReason: reason }) => (
              <li key={key} className="flex items-start justify-between gap-3 py-3 first:pt-0">
                <div>
                  <h3 className="font-semibold">{name}</h3>
                  {reason && <p className="text-sm text-danger">{reason}</p>}
                </div>
                <ReviewBadge status={skillStatus} />
              </li>
            ))}
          </ul>
        )}
        <QueryStates query={available}>
          {(all) => (
            <SchemaForm
              key={skills.map(({ key }) => key).join()}
              fields={[
                {
                  name: 'skills',
                  label: 'What you can do',
                  type: 'multi',
                  options: all.filter((skill) => !isHeld(skill)).map(({ key, name }) => ({ value: key, label: name })),
                  hint: 'SeatGo checks each skill on its own.',
                },
              ]}
              schema={skillsSchema}
              defaults={{ skills: skills.map(({ key }) => key) }}
              submitLabel="Save skills"
              onSubmit={async (values) => {
                await setSkills(undefined, values)
                showToast('Skills saved')
              }}
            />
          )}
        </QueryStates>
      </Card>
      <Card title="Documents">
        <DocumentList
          requirements={requiredDocuments}
          documents={documents}
          purpose="assistance_document"
          onSubmit={(input) => addDocument(undefined, input)}
          getUrl={async (id) => (await callEndpoint(providerApi.documentUrl, { id })).url}
        />
      </Card>
      <Card title="History">
        <VerificationHistory items={history} />
      </Card>
    </div>
  )
}
