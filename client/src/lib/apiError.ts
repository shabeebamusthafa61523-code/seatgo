import { isAxiosError, isCancel } from 'axios'

interface ErrorBody {
  message?: string
  errors?: { path: string; message: string }[]
}

/** A failed API call. The message is always suitable to show on screen. */
export class ApiError extends Error {
  /** HTTP status, or undefined when no answer arrived. */
  readonly status?: number
  /** Validation messages by field name. */
  readonly fields: Record<string, string>

  constructor(message: string, status?: number, fields: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fields = fields
  }
}

/** Turns any axios failure into an ApiError. Cancelled requests are passed on unchanged. */
export function toApiError(error: unknown): unknown {
  if (error instanceof ApiError || isCancel(error) || !isAxiosError<ErrorBody>(error)) return error

  const { response } = error
  if (!response) {
    return new ApiError(
      navigator.onLine
        ? 'SeatGo is not responding. Please try again.'
        : 'You appear to be offline. Check your connection.',
    )
  }
  const { message, errors = [] } = response.data ?? {}
  const fields = Object.fromEntries(errors.map((item) => [item.path, item.message]))
  return new ApiError(
    message ?? 'Something went wrong. Please try again.',
    response.status,
    fields,
  )
}

/** No answer, or a fault on the server. Asking again may help, unlike with a refused request. */
export function isTemporary(error: unknown): boolean {
  return !(error instanceof ApiError) || error.status === undefined || error.status >= 500
}
