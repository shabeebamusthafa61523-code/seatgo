import type { ReactNode } from 'react'
import { ProfileGate } from '@/components/service/ProfileGate'
import { useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { operatorApi } from '@/services/rental.api'
import type { RentalOperator } from '@/types/rental'

/** A page for registered operators. */
export function OperatorGate({ children }: { children: (operator: RentalOperator) => ReactNode }) {
  const query = useServiceQuery(operatorApi.profile)
  return (
    <PageContainer>
      <ProfileGate
        query={query}
        registerPath="/rental/operator/register"
        title="Hire out your vehicles"
        body="For licensed operators with commercially registered vehicles and chauffeurs."
      >
        {children}
      </ProfileGate>
    </PageContainer>
  )
}
