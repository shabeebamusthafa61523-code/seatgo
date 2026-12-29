import { useEffect, useState } from 'react'
import { ExternalLink, LocateFixed, Navigation } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { subscribeRideLocation, type LiveLocationUpdate } from '@/services/live.service'

function formatUpdated(updatedAt: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - updatedAt) / 1000))
  if (seconds < 10) return 'Updated just now'
  if (seconds < 60) return `Updated ${seconds}s ago`
  return `Updated ${Math.round(seconds / 60)}m ago`
}

/** Live driver location card shown only to confirmed passengers of a ride. */
export function LiveDriverLocationCard({ rideId }: { rideId: string }) {
  const [location, setLocation] = useState<LiveLocationUpdate | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    return subscribeRideLocation(rideId, (update) => {
      setLocation(update)
      setNow(Date.now())
    })
  }, [rideId])

  useEffect(() => {
    if (!location) return
    const timer = window.setInterval(() => setNow(Date.now()), 5000)
    return () => window.clearInterval(timer)
  }, [location])

  const delta = 0.015
  const mapUrl = location
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${location.lng - delta}%2C${location.lat - delta}%2C${location.lng + delta}%2C${location.lat + delta}&layer=mapnik&marker=${location.lat}%2C${location.lng}`
    : undefined
  const mapsLink = location
    ? `https://www.google.com/maps?q=${location.lat},${location.lng}`
    : undefined

  return (
    <Card
      title="Driver live location"
      action={
        <Badge tone={location ? 'green' : 'amber'}>
          {location ? 'Live' : 'Waiting for GPS'}
        </Badge>
      }
    >
      {!location ? (
        <div className="flex items-center gap-3 text-sm text-muted">
          <LocateFixed className="size-5 shrink-0 text-primary" aria-hidden />
          <p>
            The driver’s live location will appear here automatically once they start the ride and
            share GPS.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="overflow-hidden rounded-xl border border-line bg-canvas">
            <iframe
              title="Driver live location map"
              src={mapUrl}
              className="h-56 w-full border-0"
              loading="lazy"
            />
          </div>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-1.5 text-muted">
              <Navigation className="size-4 text-primary" aria-hidden />
              {formatUpdated(location.updatedAt, now)}
            </span>
            <a
              href={mapsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-bold text-primary-dark hover:underline"
            >
              Open in Maps
              <ExternalLink className="size-4" aria-hidden />
            </a>
          </div>
        </div>
      )}
    </Card>
  )
}
