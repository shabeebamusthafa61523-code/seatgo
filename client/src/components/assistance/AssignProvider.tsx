import { ActionForm } from '@/components/service/ActionForm'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { choice, REASON, reasonSchema } from '@/lib/serviceSchemas'
import { adminApi } from '@/services/assistance.api'

const assignSchema = reasonSchema.extend({ providerId: choice('Choose a provider') })

/** Gives a request to a provider by hand. The API checks the skill again. */
export function AssignProvider({ code }: { code: string }) {
  const board = useServiceQuery(adminApi.board)
  const assign = useServiceAction(adminApi.assign)
  const free = (board.data?.providers ?? []).filter(({ isBusy }) => !isBusy)
  return (
    <ActionForm
      label="Assign a provider"
      title={`Assign ${code}`}
      body={free.length === 0 ? 'No provider is online and free right now.' : 'Call the provider first. They get the job at once.'}
      confirmLabel="Assign"
      doneMessage="Provider assigned"
      fields={[
        {
          name: 'providerId',
          label: 'Provider',
          type: 'select',
          options: free.map(({ id, name, skills }) => ({ value: id, label: `${name} (${skills.join(', ')})` })),
        },
        ...REASON,
      ]}
      schema={assignSchema}
      onSubmit={(values) => assign({ code }, values)}
    />
  )
}
