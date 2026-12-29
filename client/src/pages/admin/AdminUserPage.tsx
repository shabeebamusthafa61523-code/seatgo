import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { AdminDetails } from '@/components/admin/AdminDetails'
import { UserBadge } from '@/components/admin/badges'
import { ReasonSheet } from '@/components/admin/ReasonSheet'
import { VerificationBadge } from '@/components/driver/VerificationBadge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { DetailList } from '@/components/ui/DetailList'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { PageHeader } from '@/components/ui/PageHeader'
import { useAdminUser, useSetUserStatus } from '@/hooks/useAdmin'
import { PageContainer } from '@/layouts/PageContainer'
import { formatFullDate } from '@/lib/date'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import type { AdminUser } from '@/types/admin'

export function AdminUserPage() {
  const { userId = '' } = useParams()
  const query = useAdminUser(userId)

  return (
    <PageContainer>
      <PageHeader title={query.data?.name ?? 'User'} backTo="/admin/users" />
      <AdminDetails query={query}>
        {(user) => (
          <div className="space-y-4">
            <Card title="Account" action={<UserBadge status={user.status} />}>
              <DetailList
                items={[
                  ['Phone', user.phone],
                  ['Email', user.email ?? 'Not added'],
                  ['Roles', user.roles.join(' and ')],
                  ['Joined', formatFullDate(user.createdAt)],
                  ['Bookings made', user.bookings.toLocaleString('en-IN')],
                  ['Rides published', user.rides.toLocaleString('en-IN')],
                ]}
              />
            </Card>
            {user.verificationStatus && (
              <Card
                title="Driver profile"
                action={<VerificationBadge status={user.verificationStatus} />}
              >
                <ButtonLink
                  to={`/admin/drivers/${user.id}`}
                  variant="secondary"
                  className="w-full"
                >
                  Licence, vehicles and documents
                </ButtonLink>
              </Card>
            )}
            <AccessCard user={user} />
          </div>
        )}
      </AdminDetails>
    </PageContainer>
  )
}

function AccessCard({ user: { id, name, status } }: { user: AdminUser }) {
  const [isSuspending, setIsSuspending] = useState(false)
  const showToast = useUiStore((state) => state.showToast)
  const isSelf = useAuthStore((state) => state.user?.id === id)
  const { mutate, isPending, error, reset } = useSetUserStatus()

  // The API refuses this too, so that nobody locks themselves out.
  if (isSelf) return null

  function suspend(reason: string) {
    mutate(
      { id, status: 'suspended', reason },
      {
        onSuccess: () => {
          setIsSuspending(false)
          showToast('Account suspended')
        },
      },
    )
  }

  return (
    <Card title="Access">
      {status === 'active' ? (
        <>
          <p className="mb-4 text-sm text-muted">
            Suspending signs this person out at once and hides their rides from search. Bookings
            that are already accepted stay in place, so cancel affected rides separately.
          </p>
          <Button
            variant="danger"
            className="w-full"
            onClick={() => {
              reset()
              setIsSuspending(true)
            }}
          >
            Suspend account
          </Button>
        </>
      ) : (
        <>
          <p className="mb-4 text-sm text-muted">This person cannot sign in.</p>
          <Button
            className="w-full"
            loading={isPending}
            onClick={() =>
              mutate({ id, status: 'active' }, { onSuccess: () => showToast('Account reactivated') })
            }
          >
            Reactivate account
          </Button>
          <FieldMessage error={error?.message} />
        </>
      )}
      <ReasonSheet
        open={isSuspending}
        title={`Suspend ${name}?`}
        body="The reason is kept in the admin activity log."
        confirmLabel="Suspend"
        loading={isPending}
        error={error}
        onConfirm={suspend}
        onClose={() => setIsSuspending(false)}
      />
    </Card>
  )
}
