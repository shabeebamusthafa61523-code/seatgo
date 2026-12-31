import { Card } from '@/components/ui/Card'
import { FieldMessage } from '@/components/ui/FieldMessage'
import { Switch } from '@/components/ui/Switch'
import { useSetAvailability } from '@/hooks/useGoods'
import type { GoodsProvider } from '@/types/goods'

export function AvailabilityCard({ provider }: { provider: GoodsProvider }) {
  const { mutate, isPending, variables, error } = useSetAvailability()
  const canWork = provider.verificationStatus === 'verified' && !provider.isSuspended
  // Shows the choice at once, and goes back if it is refused.
  const isAvailable = isPending ? variables : provider.isAvailable

  return (
    <Card title="Availability">
      {canWork ? (
        <>
          <Switch
            label={isAvailable ? 'Available for goods jobs' : 'Not available'}
            description={
              isAvailable
                ? 'You are offered requests in your areas that suit your vehicles'
                : 'You are not offered any requests. Current jobs carry on'
            }
            checked={isAvailable}
            onChange={(next) => !isPending && mutate(next)}
          />
          <FieldMessage error={error?.message} />
        </>
      ) : (
        <p className="text-sm text-muted">
          {provider.isSuspended
            ? 'You cannot take new goods jobs while your account is suspended.'
            : 'You can turn this on once SeatGo has verified you for goods transport.'}
        </p>
      )}
    </Card>
  )
}
