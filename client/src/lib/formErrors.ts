import { ApiError } from '@/lib/apiError'

/** Messages to show under single fields. */
export function getFieldErrors(error: Error | null): Record<string, string> {
  return error instanceof ApiError ? error.fields : {}
}

/** The message for the form as a whole, unless the fields already explain the problem. */
export function getFormError(error: Error | null): string | undefined {
  return Object.keys(getFieldErrors(error)).length > 0 ? undefined : error?.message
}
