export interface AuthUser {
  id: string
  name: string
  email: string
  phone: string
  photoUrl?: string
  /** A driver account also has the passenger role. */
  roles: ('passenger' | 'driver' | 'admin')[]
}

/** Returned by sign-in, registration and refresh. The refresh token travels in a cookie. */
export interface Session {
  user: AuthUser
  accessToken: string
}

export interface LoginInput {
  /** Email address or phone number. */
  identifier: string
  password: string
}

export interface RegisterInput {
  name: string
  email: string
  phone: string
  password: string
}
