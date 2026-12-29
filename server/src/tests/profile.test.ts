import assert from 'node:assert/strict'
import { test } from 'node:test'
import request from 'supertest'
import { app, createAdmin, newAccount, nextIp, PASSWORD, signUp, useDatabase } from './helpers.js'

useDatabase()

const ME = '/api/users/me'
const PASSENGER = '/api/users/me/passenger'

test('a new passenger starts with an empty profile in the shape the client uses', async () => {
  const passenger = await signUp('passenger')
  const { body } = await passenger.get(PASSENGER).expect(200)
  assert.deepEqual(body, {
    language: 'en',
    savedLocations: [],
    settings: { rideUpdates: true, tips: true },
    rating: 0,
    ratingCount: 0,
    trips: 0,
  })
})

test('profile changes are still there after a new sign-in', async () => {
  const passenger = await signUp('passenger')
  const { email, phone } = newAccount()
  await passenger.send('patch', ME, { name: ' Asha Nair ', email, phone, currentPassword: PASSWORD }).expect(200)
  await passenger
    .send('patch', PASSENGER, {
      language: 'hi',
      savedLocations: [
        { label: 'Home', placeId: 'manjeri' },
        { label: 'College', placeId: 'thrissur' },
      ],
      settings: { rideUpdates: false, tips: true },
    })
    .expect(200)

  // The old details no longer sign in. The new ones do.
  const signIn = (identifier: string) =>
    request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', nextIp())
      .send({ identifier, password: PASSWORD })
  await signIn(passenger.account.email).expect(401)
  const { body: session } = await signIn(email).expect(200)
  assert.equal(session.user.id, passenger.id)
  assert.equal(session.user.name, 'Asha Nair')
  assert.equal(session.user.phone, `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`)

  const { body } = await request(app)
    .get(PASSENGER)
    .auth(session.accessToken as string, { type: 'bearer' })
    .expect(200)
  assert.equal(body.language, 'hi')
  assert.deepEqual(body.settings, { rideUpdates: false, tips: true })
  assert.deepEqual(
    body.savedLocations.map(({ label, placeId }: Record<string, string>) => [label, placeId]),
    [
      ['Home', 'manjeri'],
      ['College', 'thrissur'],
    ],
  )
})

test('a new phone number needs the current password, and sessions carry on', async () => {
  const passenger = await signUp('passenger')
  const { phone } = newAccount()
  const change = (body: object) => passenger.send('patch', ME, body)

  const missing = await change({ phone, name: 'Changed' }).expect(400)
  assert.equal(missing.body.errors[0].path, 'currentPassword')
  const wrong = await change({ phone, name: 'Changed', currentPassword: 'wrong' }).expect(403)
  assert.equal(wrong.body.errors[0].path, 'currentPassword')
  assert.equal((await passenger.get(ME)).body.name, 'Test Person')

  // The same number, however it is written, is not a change.
  await change({ phone: `+91 ${passenger.account.phone}`, name: 'Same Number' }).expect(200)
  await change({ phone, currentPassword: PASSWORD }).expect(200)
  await passenger.get(ME).expect(200)

  const taken = (await signUp('passenger')).account.phone
  await change({ phone: taken, currentPassword: PASSWORD }).expect(409)
})

test('limits password guesses when changing a phone number', async () => {
  const passenger = await signUp('passenger')
  const change = (currentPassword: string) =>
    passenger.send('patch', ME, { phone: newAccount().phone, currentPassword })
  for (let i = 0; i < 10; i++) await change('wrong').expect(403)
  await change(PASSWORD).expect(429)
  await passenger.send('patch', ME, { name: 'Still Works' }).expect(200)
})

test('an email address can be removed and added again', async () => {
  const [one, two] = [await signUp('passenger'), await signUp('passenger')]
  for (const { send } of [one, two]) {
    const { body } = await send('patch', ME, { email: null }).expect(200)
    assert.equal('email' in body, false)
  }
  // The address is free again, and still belongs to one account at a time.
  await two.send('patch', ME, { email: one.account.email }).expect(200)
  await one.send('patch', ME, { email: one.account.email }).expect(409)
})

test('changing one part of a profile leaves the others alone', async () => {
  const passenger = await signUp('passenger')
  const savedLocations = [{ label: 'Work', placeId: 'kochi' }]
  await passenger.send('patch', PASSENGER, { savedLocations }).expect(200)
  const { body } = await passenger.send('patch', PASSENGER, { language: 'ml' }).expect(200)
  assert.equal(body.savedLocations.length, 1)
  const cleared = await passenger.send('patch', PASSENGER, { savedLocations: [] }).expect(200)
  assert.deepEqual(cleared.body.savedLocations, [])
  assert.equal(cleared.body.language, 'ml')
})

test('nobody can read or change the profile of someone else', async () => {
  const [owner, other] = [await signUp('passenger', 'Owner'), await signUp('passenger', 'Other')]
  await owner
    .send('patch', PASSENGER, { savedLocations: [{ label: 'Home', placeId: 'kochi' }] })
    .expect(200)
  const [ownerBefore, profileBefore] = [
    (await owner.get(ME).expect(200)).body,
    (await owner.get(PASSENGER).expect(200)).body,
  ]

  // An account ID in the request is ignored: the token alone decides whose profile it is.
  const target = { id: owner.id, _id: owner.id, user: owner.id, userId: owner.id }
  const query = `?id=${owner.id}&user=${owner.id}&userId=${owner.id}`
  assert.equal((await other.get(ME + query).expect(200)).body.id, other.id)
  assert.deepEqual((await other.get(PASSENGER + query).expect(200)).body.savedLocations, [])
  const renamed = await other.send('patch', ME + query, { ...target, name: 'Taken' }).expect(200)
  assert.equal(renamed.body.id, other.id)
  await other
    .send('patch', PASSENGER + query, { ...target, language: 'ml', savedLocations: [] })
    .expect(200)

  // No address leads to another account either.
  for (const path of [`/api/users/${owner.id}`, `/api/users/${owner.id}/passenger`]) {
    await other.get(path).expect(404)
    await other.send('patch', path, { name: 'Taken' }).expect(404)
  }

  assert.deepEqual((await owner.get(ME).expect(200)).body, ownerBefore)
  assert.deepEqual((await owner.get(PASSENGER).expect(200)).body, profileBefore)
})

test('a passenger cannot give themselves roles, ratings or trips', async () => {
  const passenger = await signUp('passenger')
  await passenger.send('patch', ME, { roles: ['admin'], status: 'suspended' }).expect(200)
  assert.deepEqual((await passenger.get(ME).expect(200)).body.roles, ['passenger'])
  const { body } = await passenger
    .send('patch', PASSENGER, { rating: 5, ratingCount: 99, tripsCompleted: 99, trips: 99 })
    .expect(200)
  assert.deepEqual([body.rating, body.ratingCount, body.trips], [0, 0, 0])
})

test('profiles need a sign-in and the passenger role', async () => {
  for (const path of [ME, PASSENGER]) {
    await request(app).get(path).expect(401)
    await request(app).patch(path).send({}).expect(401)
  }
  const admin = await createAdmin()
  await admin.get(PASSENGER).expect(403)
  await admin.send('patch', PASSENGER, { language: 'ml' }).expect(403)
})

test('refuses invalid profile details and names the field', async () => {
  const passenger = await signUp('passenger')
  const fieldOf = async (path: string, body: object) => {
    const res = await passenger.send('patch', path, body).expect(400)
    return (res.body as { errors: { path: string }[] }).errors[0]?.path
  }
  assert.equal(await fieldOf(ME, { name: ' ' }), 'name')
  assert.equal(await fieldOf(ME, { phone: '12345' }), 'phone')
  assert.equal(await fieldOf(ME, { email: 'nobody' }), 'email')
  assert.equal(await fieldOf(PASSENGER, { language: 'fr' }), 'language')
  assert.equal(await fieldOf(PASSENGER, { settings: { tips: true } }), 'settings.rideUpdates')
  const place = (placeId: string) => ({ label: 'Home', placeId })
  assert.equal(
    await fieldOf(PASSENGER, { savedLocations: [place('mumbai')] }),
    'savedLocations.0.placeId',
  )
  assert.equal(
    await fieldOf(PASSENGER, { savedLocations: Array(11).fill(place('kochi')) }),
    'savedLocations',
  )
})
