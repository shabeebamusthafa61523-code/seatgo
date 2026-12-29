import { ApiError, toApiError } from '@/lib/apiError'
import { queryClient } from '@/lib/queryClient'
import { createHttpClient } from '@/services/http'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'
import type { LoginInput, RegisterInput, Session } from '@/types/auth'

/** Has no token handling of its own, so a refused refresh cannot start another refresh. */
const client = createHttpClient()
client.interceptors.response.use(undefined, (error: unknown) => Promise.reject(toApiError(error)))

const CONFLICT_RETRIES = 2
const CONFLICT_DELAY_MS = 700

type TabMessage = { type: 'signedIn'; userId: string } | { type: 'signedOut' }
const tabs = new BroadcastChannel('seatgo-auth')

/**
 * All tabs share one refresh cookie, and each token works only once. The lock makes tabs take
 * turns, so that two of them never spend the same token.
 */
async function withCookieLock<Result>(work: () => Promise<Result>): Promise<Result> {
  // Browsers offer locks only on HTTPS and localhost.
  if (!('locks' in navigator)) return work()
  return navigator.locks.request('seatgo-auth', work)
}

/** Drops everything loaded for the previous person and reloads what is on screen. */
function resetCache(): void {
  queryClient.getMutationCache().clear()
  void queryClient.resetQueries()
}

function applySession(session: Session): Session {
  const previousId = useAuthStore.getState().user?.id
  useAuthStore.getState().setSession(session)
  if (previousId !== session.user.id) resetCache()
  return session
}

function clearSession(): void {
  if (useAuthStore.getState().status === 'guest') return
  useAuthStore.getState().clearSession()
  resetCache()
}

function notifyTabs(message: TabMessage): void {
  tabs.postMessage(message)
}

async function signIn(path: string, input: LoginInput | RegisterInput): Promise<void> {
  const { data } = await withCookieLock(() => client.post<Session>(path, input))
  applySession(data)
  notifyTabs({ type: 'signedIn', userId: data.user.id })
}

export const login = (input: LoginInput) => signIn('/auth/login', input)

export async function loginWithAdminPin(pin: string): Promise<void> {
  const { data } = await withCookieLock(() => client.post<Session>('/auth/admin-pin', { pin }))
  applySession(data)
  notifyTabs({ type: 'signedIn', userId: data.user.id })
}

export const register = (role: 'passenger' | 'driver', input: RegisterInput) =>
  signIn(`/auth/register/${role}`, input)

/**
 * Ends the session on the server. The caller then leaves the page and calls `endSession`. If the
 * server cannot be reached this fails, because the cookie would still sign the person in.
 */
export async function logout(): Promise<void> {
  await withCookieLock(() => client.post('/auth/logout'))
}

export function endSession(): void {
  clearSession()
  notifyTabs({ type: 'signedOut' })
}

let refreshing: Promise<Session> | null = null

/** Gets a new access token. Calls made while one is running share its result. */
export function refreshSession(): Promise<Session> {
  refreshing ??= withCookieLock(requestRefresh)
    .then(applySession)
    .catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 401) {
        const wasSignedIn = useAuthStore.getState().status === 'signedIn'
        clearSession()
        if (wasSignedIn) useUiStore.getState().showToast(error.message)
      }
      throw error
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

async function requestRefresh(): Promise<Session> {
  for (let attempt = 0; ; attempt++) {
    try {
      return (await client.post<Session>('/auth/refresh')).data
    } catch (error) {
      // 409: the token was used a moment ago and its replacement may still be on the way.
      const isConflict = error instanceof ApiError && error.status === 409
      if (!isConflict || attempt >= CONFLICT_RETRIES) throw error
      await new Promise((resolve) => setTimeout(resolve, CONFLICT_DELAY_MS))
    }
  }
}

/** Signs the person back in after a page load, using the refresh cookie. */
export async function restoreSession(): Promise<void> {
  const { status, setStatus } = useAuthStore.getState()
  if (status !== 'signedIn') setStatus('loading')
  try {
    await refreshSession()
  } catch {
    // A refused session is already cleared. Anything else means the check did not get through.
    if (useAuthStore.getState().status === 'loading') setStatus('unavailable')
  }
}

/** Call once when the app starts. */
export function startSession(): void {
  tabs.onmessage = ({ data }: MessageEvent<TabMessage>) => {
    if (data.type === 'signedOut') clearSession()
    else if (data.userId !== useAuthStore.getState().user?.id) void restoreSession()
  }
  if (useAuthStore.getState().status === 'loading') void restoreSession()
}
