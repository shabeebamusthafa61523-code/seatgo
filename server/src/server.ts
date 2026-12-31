import { createServer } from 'node:http'
import { app } from './app.js'
import { connectDatabase, disconnectDatabase } from './config/database.js'
import { env } from './config/env.js'
import { purgeExpiredDocuments } from './services/file.service.js'
import {
  registerJobHandler,
  startJobScheduler,
  stopJobScheduler,
} from './services/job.service.js'
import { createSocketServer } from './sockets/index.js'

registerJobHandler('documents.purge_expired', async () => {
  await purgeExpiredDocuments()
})

const httpServer = createServer(app)
const io = createSocketServer(httpServer)

httpServer.on('error', (error) => {
  console.error('Server error:', error.message)
  process.exit(1)
})

const SHUTDOWN_TIMEOUT_MS = 10_000

async function shutdown(): Promise<void> {
  // Leave anyway if a connection refuses to close.
  setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref()
  stopJobScheduler()
  // Closing Socket.IO also closes the HTTP server.
  await io.close()
  await disconnectDatabase()
  process.exit(0)
}

process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)

try {
  await connectDatabase()
  startJobScheduler()
  httpServer.listen(env.PORT, () => {
    console.log(`API listening on http://localhost:${env.PORT}`)
  })
} catch (error) {
  console.error('Failed to start the server:', error instanceof Error ? error.message : error)
  process.exit(1)
}
