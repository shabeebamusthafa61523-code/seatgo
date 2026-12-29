import { CarFront } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { Button, ButtonLink } from '@/components/ui/Button'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { PageHeader } from '@/components/ui/PageHeader'
import { StateMessage } from '@/components/ui/StateMessage'
import { useBecomeDriver } from '@/hooks/useAuth'
import { PageContainer } from '@/layouts/PageContainer'
import { useAuthStore } from '@/stores/auth.store'

/** Shown to passengers who open the driver app. */
export function BecomeDriverPage() {
  const isDriver = useAuthStore(({ user }) => user?.roles.includes('driver'))
  const { mutate, isPending, error } = useBecomeDriver()

  if (isDriver) return <Navigate to="/driver" replace />

  return (
    <PageContainer>
      <PageHeader title="Drive with SeatGo" backTo="/profile" />
      <StateMessage
        icon={CarFront}
        title="Your account is for travelling"
        body="Add a driver profile to it. SeatGo checks your documents before you can post rides."
      >
        <Button loading={isPending} onClick={() => mutate()}>
          Start driving
        </Button>
        <ButtonLink to="/" variant="secondary">
          Not now
        </ButtonLink>
        <FieldMessage error={error?.message} />
      </StateMessage>
    </PageContainer>
  )
}
