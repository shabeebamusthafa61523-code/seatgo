import mongoose from 'mongoose'

export function getHealth() {
  const connected = mongoose.connection.readyState === mongoose.ConnectionStates.connected

  return {
    status: 'ok',
    database: connected ? 'connected' : 'disconnected',
    uptime: process.uptime(),
  }
}
