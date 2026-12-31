import { RenterVerificationForm } from '@/components/rental/RenterVerificationForm'
import { QueryStates } from '@/components/service/QueryStates'
import { PageHeader } from '@/components/ui/PageHeader'
import { useServiceQuery } from '@/hooks/useService'
import { PageContainer } from '@/layouts/PageContainer'
import { renterApi } from '@/services/rental.api'

export function RenterVerificationPage() {
  const query = useServiceQuery(renterApi.verification)
  return (
    <PageContainer>
      <PageHeader title="Renter verification" backTo="/rental" />
      <QueryStates query={query}>{(data) => <RenterVerificationForm verification={data} />}</QueryStates>
    </PageContainer>
  )
}
