import type { ErrorRequestHandler } from 'express'
import { mongo } from 'mongoose'
import { AppError } from '../utils/AppError.js'

/** Errors raised by Express itself, such as malformed JSON, carry a 4xx status. */
function getClientErrorStatus(err: unknown): number | undefined {
  if (!(err instanceof Error) || !('status' in err)) return undefined
  const { status } = err
  return typeof status === 'number' && status >= 400 && status < 500 ? status : undefined
}

export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(err)
    return
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({ message: err.message, errors: err.errors })
    return
  }

  // A unique index refused the write. The field is not named, so accounts cannot be probed.
  if (err instanceof mongo.MongoServerError && err.code === 11000) {
    res.status(409).json({ message: 'These details are already in use' })
    return
  }

  const status = getClientErrorStatus(err)
  if (status) {
    res.status(status).json({ message: 'Invalid request' })
    return
  }

  console.error(err)
  res.status(500).json({ message: 'Internal server error' })
}
