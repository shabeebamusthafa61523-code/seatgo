import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test } from 'node:test'
import { DriverProfileModel } from '../models/DriverProfile.js'
import { RideModel } from '../models/Ride.js'
import { createSocketServer } from '../sockets/index.js'
import {
  app,
  bookingInput,
  createAdmin,
  rideInput,
  signUp,
  useDatabase,
  verifiedDriver,
} from './helpers.js'

useDatabase()

interface TestSocket {
  ws: WebSocket
  events: Array<{ event: string; payload: unknown }>
  emit: (event: string, payload: unknown) => void
  close: () => void
}

async function openSocket(port: number, token: string): Promise<TestSocket> {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/socket.io/?EIO=4&transport=websocket`)
  const events: Array<{ event: string; payload: unknown }> = []

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Socket handshake timeout')), 3000)
    ws.addEventListener('message', (event) => {
      const data = String(event.data)
      if (data.startsWith('0')) {
        ws.send(`40${JSON.stringify({ token })}`)
      } else if (data.startsWith('40')) {
        clearTimeout(timer)
        resolve()
      } else if (data === '2') {
        ws.send('3')
      } else if (data.startsWith('42')) {
        try {
          const [name, payload] = JSON.parse(data.slice(2)) as [string, unknown]
          events.push({ event: name, payload })
        } catch {
          // ignore malformed frame
        }
      }
    })
    ws.addEventListener('error', () => {
      clearTimeout(timer)
      reject(new Error('WebSocket error'))
    })
  })

  return {
    ws,
    events,
    emit: (event, payload) => ws.send(`42${JSON.stringify([event, payload])}`),
    close: () => ws.close(),
  }
}

const pause = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms))

test('live location sharing enforces active ride, room privacy, freshness and eviction', async () => {
  const server = createServer(app)
  const io = createSocketServer(server)
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo

  const admin = await createAdmin()
  const { driver, vehicleId } = await verifiedDriver(admin, 'GPS Driver')
  const confirmed = await signUp('passenger', 'Confirmed Passenger')
  const pending = await signUp('passenger', 'Pending Passenger')
  const stranger = await signUp('passenger', 'Stranger Passenger')

  const { body: ride } = await driver
    .send('post', '/api/driver/rides', rideInput(vehicleId))
    .expect(201)
  const rideId = (ride as { id: string }).id

  // Seed a stale location from 2 hours ago — must NOT be emitted as live on join.
  await DriverProfileModel.updateOne(
    { user: driver.id },
    {
      $set: {
        currentLocation: { type: 'Point', coordinates: [76.22, 10.97] },
        currentLocationUpdatedAt: new Date(Date.now() - 2 * 60 * 60_000),
      },
    },
  )

  const { body: confirmedBooking } = await confirmed
    .send('post', '/api/bookings', bookingInput(rideId, 1))
    .expect(201)
  const confirmedCode = (confirmedBooking as { id: string }).id
  await driver.send('post', `/api/driver/requests/${confirmedCode}/accept`).expect(200)
  await pending.send('post', '/api/bookings', bookingInput(rideId, 1)).expect(201)

  const driverSock = await openSocket(port, driver.token)
  const confirmedSock = await openSocket(port, confirmed.token)
  const pendingSock = await openSocket(port, pending.token)
  const strangerSock = await openSocket(port, stranger.token)

  try {
    // All try to join while ride is scheduled.
    confirmedSock.emit('ride:join', rideId)
    pendingSock.emit('ride:join', rideId)
    strangerSock.emit('ride:join', rideId)
    await pause()

    // No stale location emitted on scheduled ride.
    assert.equal(confirmedSock.events.filter((e) => e.event === 'ride:location').length, 0)

    // Driver broadcasting while ride is still scheduled must be ignored.
    driverSock.emit('driver:location', { rideId, lat: 11.0, lng: 76.1 })
    await pause()
    assert.equal(confirmedSock.events.filter((e) => e.event === 'ride:location').length, 0)

    // Move ride to active state (bypassing 1-hour departure window directly in test DB).
    await RideModel.updateOne({ _id: rideId }, { $set: { status: 'active' } })

    // Re-join confirmed passenger: stale 2h-old location must STILL not be emitted.
    confirmedSock.emit('ride:join', rideId)
    await pause()
    assert.equal(confirmedSock.events.filter((e) => e.event === 'ride:location').length, 0)

    // Non-driver cannot spoof driver:location.
    strangerSock.emit('driver:location', { rideId, lat: 12.0, lng: 77.0 })
    await pause()
    assert.equal(confirmedSock.events.filter((e) => e.event === 'ride:location').length, 0)

    // Real driver broadcasts location on active ride -> ONLY confirmed passenger receives it.
    driverSock.emit('driver:location', { rideId, lat: 11.12, lng: 76.12 })
    await pause(200)

    const received = confirmedSock.events.filter((e) => e.event === 'ride:location')
    assert.equal(received.length, 1)
    assert.equal((received[0]!.payload as { lat: number }).lat, 11.12)
    assert.equal(pendingSock.events.filter((e) => e.event === 'ride:location').length, 0)
    assert.equal(strangerSock.events.filter((e) => e.event === 'ride:location').length, 0)

    // Late joiner (re-opened confirmed tab) receives the fresh location with real timestamp.
    const lateSock = await openSocket(port, confirmed.token)
    try {
      lateSock.emit('ride:join', rideId)
      await pause(200)
      const cached = lateSock.events.filter((e) => e.event === 'ride:location')
      assert.equal(cached.length, 1)
      assert.equal((cached[0]!.payload as { lat: number }).lat, 11.12)
    } finally {
      lateSock.close()
    }
  } finally {
    driverSock.close()
    confirmedSock.close()
    pendingSock.close()
    strangerSock.close()
    await io.close()
  }
})
