import type { Server as HttpServer } from 'node:http'
import { Types } from 'mongoose'
import { Server } from 'socket.io'
import { env } from '../config/env.js'
import { BookingModel } from '../models/Booking.js'
import { DriverProfileModel } from '../models/DriverProfile.js'
import { RideModel } from '../models/Ride.js'
import { UserModel } from '../models/User.js'
import { readAccessToken } from '../services/token.service.js'

let io: Server | undefined

const userRoom = (userId: string) => `user:${userId}`
const rideRoom = (rideId: string) => `ride:${rideId}`

interface LocationPayload {
  rideId: string
  lat: number
  lng: number
  heading?: number | null
}

function isValidCoordinates(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  )
}

/** Attaches Socket.IO to the HTTP server. Clients connect with `auth: { token: accessToken }`. */
export function createSocketServer(httpServer: HttpServer): Server {
  io = new Server(httpServer, { cors: { origin: env.CLIENT_URL } })

  io.use(async (socket, next) => {
    try {
      const { userId, expiresAt } = readAccessToken(String(socket.handshake.auth.token))
      const user = await UserModel.findById(userId).select('status').lean()
      if (user?.status !== 'active') throw new Error('Inactive account')

      socket.data.userId = userId
      await socket.join(userRoom(userId))
      // The client reconnects with a fresh token.
      const timer = setTimeout(() => socket.disconnect(true), expiresAt.getTime() - Date.now())
      socket.on('disconnect', () => clearTimeout(timer))
      next()
    } catch {
      next(new Error('Unauthorized'))
    }
  })

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string

    /** Joins a ride room if the caller is the ride's driver or a confirmed passenger. */
    socket.on('ride:join', async (rideId: unknown) => {
      if (typeof rideId !== 'string' || !Types.ObjectId.isValid(rideId)) return
      try {
        const ride = await RideModel.findById(rideId).select('driver status').lean()
        if (!ride || (ride.status !== 'scheduled' && ride.status !== 'active')) return

        const isDriver = ride.driver.toString() === userId
        if (!isDriver) {
          const confirmed = await BookingModel.exists({
            ride: ride._id,
            passenger: userId,
            status: 'confirmed',
          })
          if (!confirmed) return
        }

        await socket.join(rideRoom(rideId))

        // Send the driver's last known position only for an active ride and if recent (<= 10 min).
        if (ride.status === 'active') {
          const profile = await DriverProfileModel.findOne({ user: ride.driver })
            .select('currentLocation currentLocationUpdatedAt')
            .lean()
          const updatedAt = profile?.currentLocationUpdatedAt?.getTime()
          const isFresh = updatedAt !== undefined && Date.now() - updatedAt <= 10 * 60_000
          if (profile?.currentLocation && isFresh) {
            const [lng, lat] = profile.currentLocation.coordinates
            socket.emit('ride:location', { rideId, lat, lng, updatedAt })
          }
        }
      } catch {
        // Ignore transient read failures.
      }
    })

    socket.on('ride:leave', (rideId: unknown) => {
      if (typeof rideId === 'string') void socket.leave(rideRoom(rideId))
    })

    /** Accepts live GPS updates only from the driver of an active ride. */
    socket.on('driver:location', async (payload: Partial<LocationPayload> | null | undefined) => {
      if (!payload || typeof payload.rideId !== 'string' || !Types.ObjectId.isValid(payload.rideId)) {
        return
      }
      if (!isValidCoordinates(payload.lat, payload.lng)) return

      try {
        const ride = await RideModel.findOne({
          _id: payload.rideId,
          driver: userId,
          status: 'active',
        })
          .select('_id')
          .lean()
        if (!ride) return

        const heading =
          typeof payload.heading === 'number' && Number.isFinite(payload.heading)
            ? payload.heading
            : undefined

        const now = new Date()
        await DriverProfileModel.updateOne(
          { user: userId },
          {
            $set: {
              currentLocation: { type: 'Point', coordinates: [payload.lng, payload.lat] },
              currentLocationUpdatedAt: now,
            },
          },
        )

        io?.to(rideRoom(payload.rideId)).emit('ride:location', {
          rideId: payload.rideId,
          lat: payload.lat,
          lng: payload.lng,
          heading,
          updatedAt: now.getTime(),
        })
      } catch {
        // Ignore transient write failures.
      }
    })
  })

  return io
}

export function emitToUser(userId: string, event: string, payload: unknown): void {
  io?.to(userRoom(userId)).emit(event, payload)
}

export function disconnectUser(userId: string): void {
  io?.in(userRoom(userId)).disconnectSockets(true)
}

/** Removes a user's sockets from a ride's live-location room (e.g. after cancellation). */
export function evictUserFromRide(userId: string, rideId: string): void {
  const userRoomSockets = io?.sockets.adapter.rooms.get(userRoom(userId))
  if (!userRoomSockets || !io) return
  for (const socketId of userRoomSockets) {
    const target = io.sockets.sockets.get(socketId)
    if (target) void target.leave(rideRoom(rideId))
  }
}
