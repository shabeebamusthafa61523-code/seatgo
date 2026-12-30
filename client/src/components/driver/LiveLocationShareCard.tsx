import { useState } from 'react'
import { LocateFixed } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmSheet } from '@/components/ui/ConfirmSheet'
import { useLiveLocationStore } from '@/stores/liveLocation.store'

/** Asks permission via a popup when a ride is active, then shares live GPS across /driver/* pages. */
export function LiveLocationShareCard({ rideId }: { rideId: string }) {
  const hasGps = typeof navigator !== 'undefined' && 'geolocation' in navigator
  const activeRideId = useLiveLocationStore((state) => state.activeRideId)
  const isSharingStore = useLiveLocationStore((state) => state.sharing)
  const lastSentAt = useLiveLocationStore((state) => state.lastSentAt)
  const error = useLiveLocationStore((state) => state.error)
  const startSharing = useLiveLocationStore((state) => state.startSharing)
  const stopSharing = useLiveLocationStore((state) => state.stopSharing)

  const sharing = isSharingStore && activeRideId === rideId
  const [promptOpen, setPromptOpen] = useState(hasGps && !sharing)

  return (
    <>
      <Card
        title="Live location sharing"
        action={
          <Badge tone={sharing && !error ? 'green' : 'amber'}>
            {sharing && !error ? 'Sharing' : 'Paused'}
          </Badge>
        }
      >
        <div className="flex items-start gap-3 text-sm">
          <LocateFixed className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-muted">
              {sharing
                ? lastSentAt
                  ? 'Confirmed passengers can see your live taxi location even while you browse other pages.'
                  : 'Getting your GPS position to share with confirmed passengers…'
                : 'Live location sharing is paused. Turn it on so confirmed passengers can track your arrival.'}
            </p>
            {(error ?? (!hasGps ? 'GPS is not supported on this device or browser.' : undefined)) && (
              <p role="alert" className="rounded-xl bg-accent-soft px-3 py-2 text-xs font-semibold text-accent-ink">
                {error ?? 'GPS is not supported on this device or browser.'}
              </p>
            )}
            <Button
              type="button"
              variant="secondary"
              disabled={!hasGps}
              onClick={() => (sharing ? stopSharing() : startSharing(rideId))}
              className="w-full"
            >
              {sharing ? 'Pause sharing' : 'Share live location'}
            </Button>
          </div>
        </div>
      </Card>

      <ConfirmSheet
        open={promptOpen}
        title="Share your live location?"
        body="Let confirmed passengers see your taxi’s live location on the map while this journey is active. Sharing continues as you switch pages and stops when the ride ends."
        confirmLabel="Turn on GPS & share"
        dismissLabel="Not now"
        loading={false}
        error={null}
        onConfirm={() => {
          setPromptOpen(false)
          startSharing(rideId)
        }}
        onClose={() => setPromptOpen(false)}
      />
    </>
  )
}
