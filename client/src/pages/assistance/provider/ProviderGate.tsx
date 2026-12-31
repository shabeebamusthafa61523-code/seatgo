import type { ReactNode } from 'react'
import { ProfileGate } from '@/components/service/ProfileGate'
import { useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { providerApi } from '@/services/assistance.api'
import type { AssistanceProvider } from '@/types/assistance'

/** A page for registered providers. */
export function ProviderGate({ children }: { children: (provider: AssistanceProvider) => ReactNode }) {
  const query = useServiceQuery(providerApi.profile)
  return (
    <PageContainer>
      <ProfileGate
        query={query}
        registerPath="/assistance/provider/register"
        title="Help people on the road"
        body="Register your tow truck, workshop or repair service to get requests near you."
      >
        {children}
      </ProfileGate>
    </PageContainer>
  )
}
