import { useEffect, useRef, useState } from 'react'
import { LocateFixed } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmSheet } from '@/components/ui/ConfirmSheet'
import { sendDriverLocation } from '@/services/live.service'

const SEND_INTERVAL_MS = 5000

/** Asks permission via a popup when a ride is active, then shares live GPS with confirmed passengers. */
export function LiveLocationShareCard({ rideId }: { rideId: string }) {
  const hasGps = typeof navigator !== 'undefined' && 'geolocation' in navigator
  const [sharing, setSharing] = useState(false)
  const [promptOpen, setPromptOpen] = useState(hasGps)
  const [lastSentAt, setLastSentAt] = useState<number>()
  const [error, setError] = useState<string | undefined>(
    hasGps ? undefined : 'GPS is not supported on this device or browser.',
  )
  const lastEmitRef = useRef(0)

  useEffect(() => {
    if (!sharing || !hasGps) return

    const watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        setError(undefined)
        const now = Date.now()
        if (now - lastEmitRef.current < SEND_INTERVAL_MS) return
        lastEmitRef.current = now
        sendDriverLocation({
          rideId,
          lat: coords.latitude,
          lng: coords.longitude,
          heading: coords.heading ?? undefined,
        })
        setLastSentAt(now)
      },
      (geoError) => {
        if (geoError.code === geoError.PERMISSION_DENIED) {
          setError('Location permission denied. Turn on GPS and allow location access to share with passengers.')
        } else {
          setError('Waiting for GPS signal. Check that location is turned on.')
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15_000 },
    )

    return () => navigator.geolocation.clearWatch(watchId)
  }, [hasGps, rideId, sharing])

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
                  ? 'Confirmed passengers can see your live taxi location on the booking page.'
                  : 'Getting your GPS position to share with confirmed passengers…'
                : 'Live location sharing is paused. Turn it on so confirmed passengers can track your arrival.'}
            </p>
            {error && (
              <p role="alert" className="rounded-xl bg-accent-soft px-3 py-2 text-xs font-semibold text-accent-ink">
                {error}
              </p>
            )}
            <Button
              type="button"
              variant="secondary"
              disabled={!hasGps}
              onClick={() => setSharing((prev) => !prev)}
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
        body="Let confirmed passengers see your taxi’s live location on the map while this journey is active. Sharing stops automatically when the ride ends."
        confirmLabel="Turn on GPS & share"
        dismissLabel="Not now"
        loading={false}
        error={null}
        onConfirm={() => {
          setPromptOpen(false)
          setSharing(true)
        }}
        onClose={() => setPromptOpen(false)}
      />
    </>
  )
}
