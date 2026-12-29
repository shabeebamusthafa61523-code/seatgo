import { create } from 'zustand'
import type { AuthUser, Session } from '@/types/auth'

/**
 * Remembers only that someone signed in here, so guests do not wait for a session check.
 * The tokens are never written to browser storage.
 */
const HINT_KEY = 'seatgo-signed-in'

function hasHint(): boolean {
  try {
    return localStorage.getItem(HINT_KEY) !== null
  } catch {
    return false
  }
}

function saveHint(isSignedIn: boolean): void {
  try {
    if (isSignedIn) localStorage.setItem(HINT_KEY, '1')
    else localStorage.removeItem(HINT_KEY)
  } catch {
    // Storage is blocked. The session then lasts until the page is reloaded.
  }
}

interface AuthState {
  /** `unavailable` means the session could not be checked, for example while offline. */
  status: 'loading' | 'signedIn' | 'guest' | 'unavailable'
  user: AuthUser | null
  /** Kept in memory only. */
  accessToken: string | null
  setSession: (session: Session) => void
  setUser: (user: AuthUser) => void
  setStatus: (status: 'loading' | 'unavailable') => void
  clearSession: () => void
}

/** Change the session through services/auth.service, which also clears cached data. */
export const useAuthStore = create<AuthState>()((set) => ({
  status: hasHint() ? 'loading' : 'guest',
  user: null,
  accessToken: null,
  setSession: ({ user, accessToken }) => {
    saveHint(true)
    set({ status: 'signedIn', user, accessToken })
  },
  setUser: (user) => set({ user }),
  setStatus: (status) => set({ status }),
  clearSession: () => {
    saveHint(false)
    set({ status: 'guest', user: null, accessToken: null })
  },
}))
