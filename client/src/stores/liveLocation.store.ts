import { create } from 'zustand'
import { sendDriverLocation } from '@/services/live.service'
import { useAuthStore } from '@/stores/auth.store'

const SEND_INTERVAL_MS = 5000

let watchId: number | null = null
let lastEmitAt = 0

function clearWatcher(): void {
  if (watchId !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
    navigator.geolocation.clearWatch(watchId)
  }
  watchId = null
  lastEmitAt = 0
}

interface LiveLocationState {
  activeRideId: string | null
  sharing: boolean
  lastSentAt?: number
  error?: string
  startSharing: (rideId: string) => void
  stopSharing: () => void
}

/**
 * Holds the driver's live GPS watcher outside individual pages so navigating
 * between /driver/* tabs does not interrupt location sharing during an active ride.
 */
export const useLiveLocationStore = create<LiveLocationState>((set, get) => ({
  activeRideId: null,
  sharing: false,
  lastSentAt: undefined,
  error: undefined,

  startSharing: (rideId) => {
    if (get().sharing && get().activeRideId === rideId) return
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      set({
        activeRideId: rideId,
        sharing: false,
        error: 'GPS is not supported on this device or browser.',
      })
      return
    }

    clearWatcher()
    set({ activeRideId: rideId, sharing: true, error: undefined })

    watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const now = Date.now()
        if (now - lastEmitAt < SEND_INTERVAL_MS) return
        lastEmitAt = now
        sendDriverLocation({
          rideId,
          lat: coords.latitude,
          lng: coords.longitude,
          heading: coords.heading ?? undefined,
        })
        set({ lastSentAt: now, error: undefined })
      },
      (geoError) => {
        if (geoError.code === geoError.PERMISSION_DENIED) {
          clearWatcher()
          set({
            sharing: false,
            error:
              'Location permission denied. Turn on GPS and allow location access to share with passengers.',
          })
        } else {
          set({ error: 'Waiting for GPS signal. Check that location is turned on.' })
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15_000 },
    )
  },

  stopSharing: () => {
    clearWatcher()
    set({ activeRideId: null, sharing: false, lastSentAt: undefined, error: undefined })
  },
}))

// Automatically stop broadcasting GPS if the driver signs out.
useAuthStore.subscribe(({ user }) => {
  if (!user && useLiveLocationStore.getState().sharing) {
    useLiveLocationStore.getState().stopSharing()
  }
})
