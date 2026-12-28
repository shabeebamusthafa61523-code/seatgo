import { isAxiosError, type InternalAxiosRequestConfig } from 'axios'
import { ApiError, toApiError } from '@/lib/apiError'
import { refreshSession } from '@/services/auth.service'
import { createHttpClient } from '@/services/http'
import { useAuthStore } from '@/stores/auth.store'

type RequestConfig = InternalAxiosRequestConfig & {
  /** The token this request was sent with. */
  sentToken?: string
  isRetry?: boolean
}

/** The client for every API call except signing in and out. Failures are always ApiErrors. */
export const api = createHttpClient()

api.interceptors.request.use((config: RequestConfig) => {
  const { accessToken } = useAuthStore.getState()
  if (accessToken) {
    config.sentToken = accessToken
    config.headers.set('Authorization', `Bearer ${accessToken}`)
  }
  return config
})

api.interceptors.response.use(undefined, async (error: unknown) => {
  const config = isAxiosError(error) ? (error.config as RequestConfig | undefined) : undefined
  const isExpired = isAxiosError(error) && error.response?.status === 401
  if (!isExpired || !config?.sentToken || config.isRetry) throw toApiError(error)

  // The API refused the token before doing anything, so sending the request again is safe.
  await renewToken(config.sentToken)
  config.isRetry = true
  return api(config)
})

async function renewToken(sentToken: string): Promise<void> {
  const { accessToken, user } = useAuthStore.getState()
  // Another request may have renewed it already.
  if (accessToken !== sentToken) {
    if (accessToken) return
    throw new ApiError('Sign in to continue', 401)
  }

  const session = await refreshSession()
  // Someone else signed in from another tab. Never repeat this request in their name.
  if (session.user.id !== user?.id) throw new ApiError('You are signed in as someone else.', 401)
}
