import { useEffect, useState } from 'react'
import { callEndpoint } from '@/services/contract'
import { providerApi } from '@/services/assistance.api'

const EVERY_MS = 20_000

/** Sends the provider's position while they are online. Returns a problem to show, if any. */
export function usePositionSharing(isOn: boolean): string | undefined {
  const [problem, setProblem] = useState<string>()

  useEffect(() => {
    if (!isOn || !('geolocation' in navigator)) return
    let sentAt = 0
    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (Date.now() - sentAt < EVERY_MS) return
        sentAt = Date.now()
        callEndpoint(providerApi.sendPosition, undefined, {
          lat: coords.latitude,
          lng: coords.longitude,
          accuracyM: Math.round(coords.accuracy),
        }).then(
          () => setProblem(undefined),
          () => setProblem('Your position could not be sent. Check your connection.'),
        )
      },
      () => setProblem('Allow location access, or you will not get offers near you.'),
      { enableHighAccuracy: true, maximumAge: 10_000 },
    )
    return () => navigator.geolocation.clearWatch(watch)
  }, [isOn])

  if (!isOn) return undefined
  return 'geolocation' in navigator ? problem : 'This device cannot share its position.'
}
