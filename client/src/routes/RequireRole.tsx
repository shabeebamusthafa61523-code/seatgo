import { ShieldX } from 'lucide-react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { SignOutButton } from '@/components/auth/SignOutButton'
import type { Role } from '@/components/navItems'
import { ButtonLink } from '@/components/ui/Button'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { PageContainer } from '@/layouts/PageContainer'
import { restoreSession } from '@/services/auth.service'
import { useAuthStore } from '@/stores/auth.store'

const UNAVAILABLE = new Error('We could not check your sign-in. Check your connection.')

/**
 * Shows its child routes only to people with a role. This is for a clear experience: the API
 * checks every request itself.
 */
export function RequireRole({ role }: { role: Role }) {
  const { status, user } = useAuthStore()
  const { pathname, search } = useLocation()

  if (status === 'guest') return <Navigate to="/login" replace state={{ from: pathname + search }} />
  if (user?.roles.includes(role)) return <Outlet />
  if (role === 'driver' && user?.roles.includes('passenger')) {
    return <Navigate to="/become-driver" replace />
  }

  return (
    <PageContainer>
      {status === 'loading' ? (
        <SkeletonList count={3} itemClassName="h-40" />
      ) : status === 'unavailable' ? (
        <ErrorState error={UNAVAILABLE} onRetry={() => void restoreSession()} />
      ) : (
        <StateMessage
          icon={ShieldX}
          title="Not available for this account"
          body={
            role === 'admin'
              ? 'Only SeatGo admins can open this page.'
              : 'Sign in with a passenger or driver account to open this page.'
          }
        >
          {user?.roles.includes('admin') && <ButtonLink to="/admin">Open the admin app</ButtonLink>}
          <SignOutButton redirectTo="/login" />
        </StateMessage>
      )}
    </PageContainer>
  )
}
