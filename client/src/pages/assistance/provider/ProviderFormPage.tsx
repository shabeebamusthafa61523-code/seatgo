import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LocationPicker, type PickedLocation } from '@/components/service/LocationPicker'
import { QueryStates } from '@/components/service/QueryStates'
import { SchemaForm } from '@/components/service/SchemaForm'
import { Card } from '@/components/ui/Card'
import { PageHeader } from '@/components/ui/PageHeader'
import { useServiceAction, useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { PROVIDER_FIELDS, providerSchema } from '@/lib/assistanceSchemas'
import { providerApi } from '@/services/assistance.api'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import type { AssistanceProvider, AssistanceProviderInput } from '@/types/assistance'

export function ProviderRegisterPage() {
  const register = useServiceAction(providerApi.register)
  return (
    <PageContainer>
      <PageHeader title="Register for assistance work" backTo="/assistance/provider" />
      <ProviderForm submitLabel="Register" done="Registered. Next, choose your skills" onSave={(input) => register(undefined, input)} />
    </PageContainer>
  )
}

export function ProviderProfilePage() {
  const query = useServiceQuery(providerApi.profile)
  const update = useServiceAction(providerApi.updateProfile)
  return (
    <PageContainer>
      <PageHeader title="Provider profile" backTo="/assistance/provider" />
      <QueryStates query={query}>
        {(provider) => (
          <ProviderForm
            provider={provider}
            submitLabel="Save changes"
            done="Profile saved"
            onSave={(input) => update(undefined, input)}
          />
        )}
      </QueryStates>
    </PageContainer>
  )
}

interface ProviderFormProps {
  provider?: AssistanceProvider
  submitLabel: string
  done: string
  onSave: (input: AssistanceProviderInput) => Promise<unknown>
}

function ProviderForm({ provider, submitLabel, done, onSave }: ProviderFormProps) {
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const showToast = useUiStore((state) => state.showToast)
  const [base, setBase] = useState<PickedLocation>(provider?.base ?? { landmark: '' })
  const [baseError, setBaseError] = useState<string>()

  return (
    <Card>
      <SchemaForm
        fields={PROVIDER_FIELDS}
        schema={providerSchema}
        defaults={provider ?? { contactName: user?.name, phone: user?.phone, hours: { isAlwaysOpen: false } }}
        submitLabel={submitLabel}
        onSubmit={async (values) => {
          // Offers depend on the distance from here, so words alone are not enough.
          if (!base.pin || base.landmark.trim().length < 3) {
            setBaseError('Place the pin and name the place')
            return
          }
          setBaseError(undefined)
          await onSave({ ...values, base: { landmark: base.landmark.trim(), pin: base.pin } })
          showToast(done)
          void navigate('/assistance/provider/verification')
        }}
      >
        <LocationPicker
          label="Where you start from"
          hint="Your workshop or usual waiting place"
          value={base}
          error={baseError}
          onChange={setBase}
        />
      </SchemaForm>
    </Card>
  )
}
