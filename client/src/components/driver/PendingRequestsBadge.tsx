import { CountBadge } from '@/components/ui/CountBadge'
import { useBookingRequests } from '@/hooks/useDriver'

export function PendingRequestsBadge({ className }: { className?: string }) {
  const { data } = useBookingRequests()
  const pending = data?.filter(({ status }) => status === 'pending').length ?? 0
  return <CountBadge count={pending} label="pending" className={className} />
}
