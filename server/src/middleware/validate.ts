import type { RequestHandler } from 'express'
import type { ZodType, z } from 'zod'
import { AppError } from '../utils/AppError.js'

function parse(schema: ZodType, value: unknown) {
  const result = schema.safeParse(value ?? {})
  if (result.success) return result.data

  throw new AppError(
    400,
    'Validation failed',
    result.error.issues.map(({ path, message }) => ({ path: path.join('.'), message })),
  )
}

/** Validates req.body against a schema from src/validators and replaces it with the parsed value. */
export function validateBody(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    req.body = parse(schema, req.body)
    next()
  }
}

/** Validates route parameters such as IDs. */
export function validateParams(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    parse(schema, req.params)
    next()
  }
}

/** Reads a validated query string. Express makes req.query read-only, so it is returned instead. */
export function parseQuery<Schema extends ZodType>(schema: Schema, query: unknown) {
  return parse(schema, query) as z.output<Schema>
}
