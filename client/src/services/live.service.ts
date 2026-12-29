import type { Socket } from 'socket.io-client'
import { env } from '@/config/env'
import { queryClient } from '@/lib/queryClient'
import { refreshSession } from '@/services/auth.service'
import { useAuthStore } from '@/stores/auth.store'

/** Everything another person's action can change. Only what is on screen is loaded again. */
const LIVE_KEYS = ['notifications', 'bookings', 'rides', 'driver', 'admin']
const FIRST_RETRY_MS = 2000
const LAST_RETRY_MS = 60_000

let socket: Socket | null = null
let userId: string | undefined

export interface LiveLocationUpdate {
  rideId: string
  lat: number
  lng: number
  heading?: number
  updatedAt: number
}

/** Sends the driver's live GPS coordinates while a ride is active. */
export function sendDriverLocation(payload: Omit<LiveLocationUpdate, 'updatedAt'>): void {
  if (!socket?.connected) return
  socket.emit('driver:location', payload)
}

/**
 * Joins a ride's private tracking room (authorized on the server for confirmed passengers only)
 * and invokes `onLocation` whenever the driver broadcasts coordinates.
 */
export function subscribeRideLocation(
  rideId: string,
  onLocation: (update: LiveLocationUpdate) => void,
): () => void {
  const activeSocket = socket
  const handleLocation = (update: LiveLocationUpdate) => {
    if (update.rideId === rideId) onLocation(update)
  }
  const join = () => {
    activeSocket?.emit('ride:join', rideId)
  }

  if (activeSocket) {
    activeSocket.on('ride:location', handleLocation)
    activeSocket.on('connect', join)
    if (activeSocket.connected) join()
  }

  return () => {
    if (activeSocket) {
      activeSocket.off('ride:location', handleLocation)
      activeSocket.off('connect', join)
      if (activeSocket.connected) activeSocket.emit('ride:leave', rideId)
    }
  }
}

function reloadLiveData(): void {
  for (const key of LIVE_KEYS) void queryClient.invalidateQueries({ queryKey: [key] })
}

async function connect(id: string): Promise<void> {
  // Loaded only for people who are signed in.
  const { io } = await import('socket.io-client')
  if (userId !== id) return

  const current = io(new URL(env.apiUrl, window.location.href).origin, {
    // Called for every attempt, so that reconnecting uses the newest token.
    auth: (send) => send({ token: useAuthStore.getState().accessToken }),
  })
  socket = current
  let wasConnected = false
  let retryMs = FIRST_RETRY_MS

  /** The server refused or ended the connection, which happens whenever a token runs out. */
  async function renew(delayMs: number): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, delayMs))
    if (socket !== current) return
    // If the session is over, this signs the person out and with that closes the socket.
    await refreshSession().catch(() => undefined)
    if (socket === current) current.connect()
  }

  current.on('connect', () => {
    retryMs = FIRST_RETRY_MS
    // Something may have happened while the connection was down.
    if (wasConnected) reloadLiveData()
    wasConnected = true
  })
  current.on('notification', reloadLiveData)
  current.on('disconnect', (reason) => {
    // Socket.IO reconnects by itself after any other reason.
    if (reason === 'io server disconnect') void renew(0)
  })
  current.on('connect_error', () => {
    if (current.active) return
    void renew(retryMs)
    retryMs = Math.min(retryMs * 2, LAST_RETRY_MS)
  })
}

/** Keeps one connection open for whoever is signed in. Call once when the app starts. */
export function startLiveUpdates(): void {
  useAuthStore.subscribe(({ user }) => {
    if (user?.id === userId) return
    userId = user?.id
    socket?.disconnect()
    socket = null
    // Without it the app still works, but shows changes only when a page is opened again.
    if (userId) void connect(userId).catch(() => undefined)
  })
}
