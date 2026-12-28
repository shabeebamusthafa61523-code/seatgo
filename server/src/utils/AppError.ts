export interface FieldError {
  path: string
  message: string
}

/** An expected error whose message is safe to send to the client. */
export class AppError extends Error {
  readonly statusCode: number
  readonly errors?: FieldError[]

  constructor(statusCode: number, message: string, errors?: FieldError[]) {
    super(message)
    this.name = 'AppError'
    this.statusCode = statusCode
    this.errors = errors
  }
}
