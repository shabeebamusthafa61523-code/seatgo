import type { Server as HttpServer } from 'node:http'
import { Server } from 'socket.io'
import { env } from '../config/env.js'
import { UserModel } from '../models/User.js'
import { readAccessToken } from '../services/token.service.js'

let io: Server | undefined

const userRoom = (userId: string) => `user:${userId}`

/** Attaches Socket.IO to the HTTP server. Clients connect with `auth: { token: accessToken }`. */
export function createSocketServer(httpServer: HttpServer): Server {
  io = new Server(httpServer, { cors: { origin: env.CLIENT_URL } })

  io.use(async (socket, next) => {
    try {
      const { userId, expiresAt } = readAccessToken(String(socket.handshake.auth.token))
      const user = await UserModel.findById(userId).select('status').lean()
      if (user?.status !== 'active') throw new Error('Inactive account')

      await socket.join(userRoom(userId))
      // The client reconnects with a fresh token.
      const timer = setTimeout(() => socket.disconnect(true), expiresAt.getTime() - Date.now())
      socket.on('disconnect', () => clearTimeout(timer))
      next()
    } catch {
      next(new Error('Unauthorized'))
    }
  })

  return io
}

export function emitToUser(userId: string, event: string, payload: unknown): void {
  io?.to(userRoom(userId)).emit(event, payload)
}

export function disconnectUser(userId: string): void {
  io?.in(userRoom(userId)).disconnectSockets(true)
}
