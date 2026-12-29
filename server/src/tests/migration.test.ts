import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import request from 'supertest'
import { app, newAccount, nextIp, PASSWORD, signUp, useDatabase } from './helpers.js'

const { apply, inspect, needsEmailMigration, rollBack } = await import(
  '../migrations/optionalEmail.js'
)
const { UserModel } = await import('../models/User.js')
const users = UserModel.collection

useDatabase()

/** Every test starts like an existing database: no accounts, and only the old index. */
beforeEach(async () => {
  await users.deleteMany({})
  await users.dropIndexes()
  await users.createIndex({ email: 1 }, { unique: true })
  await users.createIndex({ phone: 1 }, { unique: true })
})

const post = (path: string, body: object = {}) =>
  request(app).post(`/api/auth${path}`).set('X-Forwarded-For', nextIp()).send(body)

const registerWithoutEmail = () => {
  const { name, phone, password } = newAccount()
  return post('/register/passenger', { name, phone, password })
}

const emailIndexes = async () =>
  (await users.indexes()).filter(({ key }) => 'email' in key).map(({ name }) => name)

test('keeps every account, password and session as it was', async () => {
  const { account } = await signUp('passenger')
  const session = await post('/login', { identifier: account.email, password: PASSWORD }).expect(200)
  const before = await users.find().toArray()

  await apply(users)

  assert.deepEqual(await users.find().toArray(), before)
  assert.deepEqual(await emailIndexes(), ['unique_email'])
  const cookie = session.get('Set-Cookie')![0]!.split(';')[0]!
  await post('/refresh').set('Cookie', cookie).expect(200)
  await request(app)
    .get('/api/users/me')
    .auth(session.body.accessToken as string, { type: 'bearer' })
    .expect(200)
  for (const identifier of [account.phone, account.email]) {
    await post('/login', { identifier, password: PASSWORD }).expect(200)
  }
})

test('allows many accounts without an email, and still refuses a repeated one', async () => {
  await registerWithoutEmail().expect(201)
  await registerWithoutEmail().expect(409)
  await apply(users)
  await registerWithoutEmail().expect(201)
  await registerWithoutEmail().expect(201)
  const { account } = await signUp('passenger')
  await post('/register/passenger', { ...newAccount(), email: account.email }).expect(409)
})

test('the server starts before the migration, and emails stay unique', async () => {
  await UserModel.createIndexes()
  assert.deepEqual((await emailIndexes()).sort(), ['email_1', 'unique_email'])
  assert.equal(await needsEmailMigration(users), true)
  await apply(users)
  // Repeating it changes nothing.
  await apply(users)
  assert.equal(await needsEmailMigration(users), false)
  await UserModel.createIndexes()
  assert.deepEqual(await emailIndexes(), ['unique_email'])
})

test('counts missing and null emails, and changes nothing when records need correcting', async () => {
  await users.dropIndex('email_1')
  await users.dropIndex('phone_1')
  await users.insertMany([
    { phone: '+919000000001' },
    { email: null, phone: '+919000000002' },
    { email: '', phone: '+919000000003' },
    { email: 'a@example.com', phone: '+919000000004' },
    { email: 'A@example.com', phone: '+919000000005' },
    { email: 'b@example.com', phone: '9000000006' },
    { email: 'c@example.com' },
    { email: 'd@example.com', phone: '+919000000001' },
  ])
  const report = await inspect(users)
  assert.equal(report.users, 8)
  assert.equal(report.withoutEmail, 2)
  assert.deepEqual(
    report.problems.map((problem) => problem.replace(/[0-9a-f]{24}/g, 'ID')),
    [
      'ID: empty email',
      'ID: email has capitals or spaces',
      'ID: same email as ID',
      'ID: phone missing or not in the form +91XXXXXXXXXX',
      'ID: phone missing or not in the form +91XXXXXXXXXX',
      'ID: same phone as ID',
    ],
  )
  await assert.rejects(apply(users), /Nothing was changed/)
  assert.deepEqual(await emailIndexes(), [])
})

test('accepts an empty database and one with null emails', async () => {
  await apply(users)
  await users.insertMany([
    { email: null, phone: '+919000000001' },
    { email: null, phone: '+919000000002' },
  ])
  await apply(users)
  assert.equal((await inspect(users)).withoutEmail, 2)
})

test('rolls back only while every account has an email', async () => {
  await signUp('passenger')
  await apply(users)
  await rollBack(users)
  assert.deepEqual(await emailIndexes(), ['email_1'])

  await apply(users)
  await registerWithoutEmail().expect(201)
  await assert.rejects(rollBack(users), /1 account\(s\) without an email address/)
  assert.deepEqual(await emailIndexes(), ['unique_email'])
})
