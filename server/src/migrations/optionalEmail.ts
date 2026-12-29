import { mongo } from 'mongoose'
import { UNIQUE_EMAIL_INDEX } from '../models/User.js'

/**
 * Lets several accounts exist without an email address. The old index counted a missing address
 * as a value, so only one account could go without. Only indexes change, never user records.
 */

const OLD_INDEX_NAME = 'email_1'
const PHONE = /^\+91[6-9]\d{9}$/

type Users = mongo.Collection

export interface Report {
  users: number
  withoutEmail: number
  hasOldIndex: boolean
  hasNewIndex: boolean
  /** Records to correct by hand first. They name account IDs, never contact details. */
  problems: string[]
}

const NAMESPACE_NOT_FOUND = 26

async function listIndexes(users: Users) {
  try {
    return await users.indexes()
  } catch (error) {
    // A new database has no such collection yet.
    if (error instanceof mongo.MongoServerError && error.code === NAMESPACE_NOT_FOUND) return []
    throw error
  }
}

/** Unique indexes on email alone that also cover accounts without one. */
async function findOldIndexes(users: Users): Promise<string[]> {
  return (await listIndexes(users))
    .filter(
      ({ key, unique, partialFilterExpression }) =>
        Object.keys(key).join() === 'email' && unique && !partialFilterExpression,
    )
    .map(({ name }) => name!)
}

export const needsEmailMigration = async (users: Users) => (await findOldIndexes(users)).length > 0

/** Reads only. */
export async function inspect(users: Users): Promise<Report> {
  const report: Report = {
    users: 0,
    withoutEmail: 0,
    hasOldIndex: await needsEmailMigration(users),
    hasNewIndex: (await listIndexes(users)).some(({ name }) => name === UNIQUE_EMAIL_INDEX.name),
    problems: [],
  }
  const seen = new Map<string, string>()
  const checkRepeat = (field: string, value: string, id: string) => {
    const key = `${field}:${value}`
    const first = seen.get(key)
    if (first) report.problems.push(`${id}: same ${field} as ${first}`)
    else seen.set(key, id)
  }

  for await (const user of users.find({}, { projection: { email: 1, phone: 1 } })) {
    const id = String(user._id)
    const { email, phone } = user as { email?: unknown; phone?: unknown }
    report.users++

    if (email === undefined || email === null) report.withoutEmail++
    else if (typeof email !== 'string' || !email.trim()) report.problems.push(`${id}: empty email`)
    else {
      const normal = email.trim().toLowerCase()
      if (normal !== email) report.problems.push(`${id}: email has capitals or spaces`)
      checkRepeat('email', normal, id)
    }

    // Phone numbers are how people sign in, so every account needs a good one.
    if (typeof phone !== 'string' || !PHONE.test(phone)) {
      report.problems.push(`${id}: phone missing or not in the form +91XXXXXXXXXX`)
    } else checkRepeat('phone', phone, id)
  }
  return report
}

function refuse(problems: string[]): void {
  if (problems.length) throw new Error(`Nothing was changed. Correct first:\n${problems.join('\n')}`)
}

/** Safe to repeat. The new index is ready before the old one goes, so emails stay unique. */
export async function apply(users: Users): Promise<void> {
  refuse((await inspect(users)).problems)
  const { key, ...options } = UNIQUE_EMAIL_INDEX
  await users.createIndex(key, options)
  for (const name of await findOldIndexes(users)) await users.dropIndex(name)
}

/** Goes back to the index that earlier versions of the server need. */
export async function rollBack(users: Users): Promise<void> {
  const { problems, withoutEmail, hasNewIndex } = await inspect(users)
  if (withoutEmail) problems.push(`${withoutEmail} account(s) without an email address`)
  refuse(problems)
  await users.createIndex({ email: 1 }, { name: OLD_INDEX_NAME, unique: true })
  if (hasNewIndex) await users.dropIndex(UNIQUE_EMAIL_INDEX.name)
}
