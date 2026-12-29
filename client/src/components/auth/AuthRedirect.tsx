import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { SkeletonList } from '@/components/ui/Skeleton'
import { PageContainer } from '@/layouts/PageContainer'
import { useAuthStore } from '@/stores/auth.store'

/** Wraps the sign-in screens: people who are signed in go on to the page they wanted. */
export function AuthRedirect({ children }: { children: ReactNode }) {
  const { status, user } = useAuthStore()
  const { state } = useLocation() as { state: { from?: string } | null }

  if (user) {
    const { roles } = user
    const home = roles.includes('admin') ? '/admin' : roles.includes('driver') ? '/driver' : '/'
    return <Navigate to={state?.from ?? home} replace />
  }
  if (status === 'loading') {
    return (
      <PageContainer>
        <SkeletonList count={1} itemClassName="h-80" />
      </PageContainer>
    )
  }
  return children
}
