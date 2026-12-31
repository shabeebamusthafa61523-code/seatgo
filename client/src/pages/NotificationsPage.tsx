import { BellOff, KeyRound, Lightbulb, Ticket, Truck, UserRound, Wrench } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/ui/PageHeader'
import { SkeletonList } from '@/components/ui/Skeleton'
import { ErrorState, StateMessage } from '@/components/ui/StateMessage'
import { useMarkNotificationsRead, useNotifications } from '@/hooks/useNotifications'
import { PageContainer } from '@/layouts/PageContainer'
import { formatTimeAgo } from '@/lib/date'

const ICONS = { ride: Ticket, goods: Truck, assistance: Wrench, rental: KeyRound, account: UserRound, tip: Lightbulb }

export function NotificationsPage() {
  const { items, unreadCount, error, refetch } = useNotifications()
  const { mutate: markRead } = useMarkNotificationsRead()

  return (
    <PageContainer>
      <PageHeader
        title="Notifications"
        action={
          items &&
          unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markRead(items.filter(({ read }) => !read).map(({ id }) => id))}
              className="min-h-11 shrink-0 text-sm font-bold text-primary-dark hover:underline"
            >
              Mark all read
            </button>
          )
        }
      />
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !items ? (
        <SkeletonList count={4} itemClassName="h-24" />
      ) : items.length === 0 ? (
        <StateMessage
          icon={BellOff}
          title="Nothing new"
          body="Updates about your rides will appear here. You can choose what to receive in your profile."
        />
      ) : (
        <ul className="space-y-3">
          {items.map(({ id, kind, title, body, createdAt, to, read }) => {
            const Icon = ICONS[kind]
            return (
              <li key={id}>
                <Link
                  to={to}
                  onClick={() => !read && markRead([id])}
                  className="flex gap-3 rounded-card bg-white p-4 shadow-card transition hover:shadow-raised"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mint text-primary">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block ${read ? 'font-semibold' : 'font-extrabold'}`}>
                      {title}
                    </span>
                    <span className="block text-sm text-muted">{body}</span>
                    <span className="mt-1 block text-xs text-muted">{formatTimeAgo(createdAt)}</span>
                  </span>
                  {!read && (
                    <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-accent">
                      <span className="sr-only">Unread</span>
                    </span>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </PageContainer>
  )
}
