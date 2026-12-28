import mongoose, { type ClientSession } from 'mongoose'

/**
 * Runs work in a transaction, retrying it when it conflicts with another one. The work may
 * therefore run more than once: keep emails, socket events and the like outside it.
 */
export function inTransaction<Result>(
  work: (session: ClientSession) => Promise<Result>,
): Promise<Result> {
  return mongoose.connection.withSession((session) =>
    session.withTransaction(() => work(session)),
  )
}
