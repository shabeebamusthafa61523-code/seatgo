import assert from 'node:assert/strict'
import { test } from 'node:test'
import jwt from 'jsonwebtoken'
import request from 'supertest'
import { app, createAdmin, newAccount, nextIp, PASSWORD, signUp, useDatabase } from './helpers.js'

const { SessionModel } = await import('../models/Session.js')
const { UserModel } = await import('../models/User.js')

useDatabase()

const post = (path: string, body: object = {}, ip = nextIp()) =>
  request(app).post(`/api/auth${path}`).set('X-Forwarded-For', ip).send(body)

const cookieOf = (res: request.Response) => res.get('Set-Cookie')?.[0] ?? ''
const refresh = (cookie: string) => post('/refresh').set('Cookie', cookie.split(';')[0]!)

test('registers a passenger without exposing the password', async () => {
  const account = newAccount()
  const res = await post('/register/passenger', account).expect(201)
  assert.deepEqual(res.body.user.roles, ['passenger'])
  assert.doesNotMatch(JSON.stringify(res.body), /argon2|password/i)
  assert.match(cookieOf(res), /HttpOnly/)
  assert.match(cookieOf(res), /SameSite=Strict/)
  assert.match(cookieOf(res), /Path=\/api\/auth/)

  const user = await UserModel.findOne({ email: account.email }).select('+passwordHash')
  assert.match(user!.passwordHash, /^\$argon2id\$/)
})

test('a new driver is never verified, whatever the request says', async () => {
  const res = await post('/register/driver', {
    ...newAccount(),
    verificationStatus: 'verified',
    roles: ['admin'],
  }).expect(201)
  assert.deepEqual(res.body.user.roles, ['passenger', 'driver'])
  const profile = await request(app)
    .get('/api/driver/profile')
    .auth(res.body.accessToken as string, { type: 'bearer' })
    .expect(200)
  assert.equal(profile.body.verificationStatus, 'unverified')
})

test('refuses a repeated email or phone without saying which', async () => {
  const account = newAccount()
  await post('/register/passenger', account).expect(201)
  const email = await post('/register/driver', {
    ...newAccount(),
    email: account.email.toUpperCase(),
  }).expect(409)
  const phone = await post('/register/passenger', {
    ...newAccount(),
    phone: `+91 ${account.phone}`,
  }).expect(409)
  assert.deepEqual(email.body, phone.body)
})

test('simultaneous registrations create one account', async () => {
  const account = newAccount()
  const results = await Promise.all([1, 2, 3].map(() => post('/register/passenger', account)))
  assert.deepEqual(results.map(({ status }) => status).sort(), [201, 409, 409])
  assert.equal(await UserModel.countDocuments({ email: account.email }), 1)
})

test('rejects invalid input, including query operators', async () => {
  const res = await post('/register/passenger', { ...newAccount(), password: 'short' }).expect(400)
  assert.equal(res.body.errors[0].path, 'password')
  await post('/login', { identifier: { $ne: null }, password: { $ne: null } }).expect(400)
  const login = await post('/login', { identifier: '12345', password: 'x' }).expect(400)
  assert.equal(login.body.errors[0].message, 'Enter a 10-digit Indian mobile number')
})

test('registers with only a name, phone number and password', async () => {
  // Two of them: a missing email must not count as a repeated one.
  for (const role of ['passenger', 'driver']) {
    const { name, phone, password } = newAccount()
    const res = await post(`/register/${role}`, { name, phone, password }).expect(201)
    assert.equal('email' in res.body.user, false)
    const login = await post('/login', { identifier: phone, password }).expect(200)
    assert.equal(login.body.user.id, res.body.user.id)
    await refresh(cookieOf(login)).expect(200)
  }
  const { name, email, password } = newAccount()
  const res = await post('/register/passenger', { name, email, password }).expect(400)
  assert.equal(res.body.errors[0].path, 'phone')
})

test('every way of writing a phone number leads to the same account', async () => {
  const { account } = await signUp('passenger')
  const [a, b] = [account.phone.slice(0, 5), account.phone.slice(5)]
  for (const phone of [`${a} ${b}`, `+91 ${a}-${b}`, `91${a}${b}`, `0${a}${b}`, `0091 ${a} ${b}`, `(${a}) ${b}`]) {
    await post('/login', { identifier: phone, password: PASSWORD }).expect(200)
    await post('/register/passenger', { ...newAccount(), phone }).expect(409)
  }
  for (const phone of ['+971501234567', '5876543210', '98765', '+0 9876543210']) {
    await post('/register/passenger', { ...newAccount(), phone }).expect(400)
  }
})

test('signs in by phone or email, and answers alike when it fails', async () => {
  const { account } = await signUp('passenger')
  await post('/login', { identifier: account.email, password: PASSWORD }).expect(200)
  await post('/login', { identifier: account.phone, password: PASSWORD }).expect(200)
  const wrong = await post('/login', { identifier: account.email, password: 'nope' }).expect(401)
  const unknown = await post('/login', { identifier: 'no@example.com', password: 'x' }).expect(401)
  assert.deepEqual(wrong.body, unknown.body)
})

test('rotates refresh tokens and ends the session when an old one returns', async () => {
  const first = cookieOf(await post('/register/passenger', newAccount()))
  const second = cookieOf(await refresh(first).expect(200))
  assert.notEqual(first, second)

  // Straight after a rotation this is probably a second tab, so the session survives.
  await refresh(first).expect(409)
  const third = cookieOf(await refresh(second).expect(200))

  await SessionModel.updateMany({}, { rotatedAt: new Date(Date.now() - 60_000) })
  await refresh(second).expect(401)
  await refresh(third).expect(401)
})

test('only one of several simultaneous refreshes succeeds', async () => {
  const cookie = cookieOf(await post('/register/passenger', newAccount()))
  const results = await Promise.all([1, 2, 3].map(() => refresh(cookie)))
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409, 409])
})

test('stores refresh tokens only as hashes', async () => {
  const cookie = cookieOf(await post('/register/passenger', newAccount()))
  const token = cookie.split(';')[0]!.split('=')[1]!
  const [id, secret] = token.split('.')
  const session = await SessionModel.findById(id).lean()
  assert.ok(session)
  assert.ok(!JSON.stringify(session).includes(secret!))
})

test('sign-out revokes the session', async () => {
  const cookie = cookieOf(await post('/register/passenger', newAccount()))
  await post('/logout').set('Cookie', cookie.split(';')[0]!).expect(204)
  await refresh(cookie).expect(401)
})

test('refuses other origins on cookie endpoints', async () => {
  const cookie = cookieOf(await post('/register/passenger', newAccount()))
  await refresh(cookie).set('Origin', 'https://evil.example').expect(403)
  await refresh(cookie).set('Origin', 'http://localhost:5173').expect(200)
})

test('refuses missing, forged, unsigned and expired access tokens', async () => {
  const { id } = await signUp('passenger')
  const secret = process.env.JWT_ACCESS_SECRET!
  const claims = { subject: id, issuer: 'seatgo-api', audience: 'seatgo-client' }
  const tokens = [
    'nonsense',
    jwt.sign({}, 'another-secret-another-secret-another', { ...claims, expiresIn: 60 }),
    jwt.sign({}, '', { ...claims, algorithm: 'none', expiresIn: 60 }),
    jwt.sign({}, secret, { ...claims, expiresIn: -10 }),
    jwt.sign({}, secret, { ...claims, audience: 'other', expiresIn: 60 }),
  ]
  await request(app).get('/api/users/me').expect(401)
  for (const token of tokens) {
    await request(app).get('/api/users/me').auth(token, { type: 'bearer' }).expect(401)
  }
})

test('separates roles', async () => {
  const passenger = await signUp('passenger')
  const driver = await signUp('driver')
  await passenger.get('/api/driver/profile').expect(403)
  await passenger.get('/api/admin/users').expect(403)
  await driver.get('/api/admin/users').expect(403)
})

test('a suspension applies at once', async () => {
  const admin = await createAdmin()
  const account = newAccount()
  const res = await post('/register/passenger', account).expect(201)
  const token = res.body.accessToken as string
  const path = `/api/admin/users/${res.body.user.id as string}/status`
  await admin.send('patch', path, { status: 'suspended' }).expect(200)
  await request(app).get('/api/users/me').auth(token, { type: 'bearer' }).expect(403)
  await refresh(cookieOf(res)).expect(401)
  await post('/login', { identifier: account.email, password: PASSWORD }).expect(403)
  await admin.send('patch', `/api/admin/users/${admin.id}/status`, { status: 'suspended' }).expect(409)
})

test('limits repeated failed sign-ins to one account from many addresses', async () => {
  const { account } = await signUp('passenger')
  const attempt = () => post('/login', { identifier: account.email, password: 'wrong' })
  for (let i = 0; i < 10; i++) await attempt().expect(401)
  await attempt().expect(429)
})

test('counts failed sign-ins by phone and by email together', async () => {
  const { account } = await signUp('passenger')
  const attempt = (identifier: string) => post('/login', { identifier, password: 'wrong' })
  for (let i = 0; i < 5; i++) {
    await attempt(account.phone).expect(401)
    await attempt(account.email).expect(401)
  }
  await attempt(account.phone).expect(429)
  await attempt(account.email).expect(429)
  // Nothing in a normal answer links the two.
  const other = (await signUp('passenger')).account
  const policies = [await attempt(other.phone), await attempt(other.email)].map(
    (res) => res.get('RateLimit-Policy') ?? '',
  )
  assert.doesNotMatch(policies.join(), /"10-in/)
})

test('limits registrations from one address', async () => {
  const ip = nextIp()
  for (let i = 0; i < 10; i++) await post('/register/passenger', {}, ip).expect(400)
  await post('/register/passenger', {}, ip).expect(429)
})

test('sends security headers and allows only the client origin', async () => {
  const res = await request(app).get('/api/health').set('Origin', 'https://evil.example').expect(200)
  assert.deepEqual([res.body.status, res.body.database], ['ok', 'connected'])
  assert.equal(res.headers['access-control-allow-origin'], 'http://localhost:5173')
  assert.equal(res.headers['access-control-allow-credentials'], 'true')
  assert.equal(res.headers['x-content-type-options'], 'nosniff')
  assert.equal(res.headers['x-powered-by'], undefined)
})
