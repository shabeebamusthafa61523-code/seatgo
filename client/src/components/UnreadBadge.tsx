import { CountBadge } from '@/components/ui/CountBadge'
import { useNotifications } from '@/hooks/useNotifications'

export function UnreadBadge({ className }: { className?: string }) {
  const { unreadCount } = useNotifications()
  return <CountBadge count={unreadCount} label="unread" className={className} />
}
