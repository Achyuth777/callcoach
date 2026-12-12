import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { acceptConsent, deleteAccount, fetchMe, login, logout, register } from './authApi'
import { AuthContext, type AuthState, type AuthValue } from './authState'
import { CONSENT_VERSION } from './consentText'

async function loadState(): Promise<AuthState> {
  try {
    const me = await fetchMe()
    return me ? { status: 'signedIn', user: me } : { status: 'signedOut' }
  } catch (error) {
    return { status: 'error', message: error instanceof Error ? error.message : 'Something went wrong.' }
  }
}

/** Holds who is signed in. The server session is the source of truth; this only mirrors `GET /auth/me`. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' })

  const refresh = useCallback(async () => {
    setState(await loadState())
  }, [])

  useEffect(() => {
    let active = true
    void loadState().then((next) => {
      if (active) setState(next)
    })
    return () => {
      active = false
    }
  }, [])

  const value = useMemo<AuthValue>(
    () => ({
      state,
      refresh,
      signIn: async (email, password) => {
        await login(email, password)
        await refresh()
      },
      signUp: async (email, password, displayName) => {
        await register(email, password, displayName)
        await login(email, password)
        await refresh()
      },
      signOut: async () => {
        await logout()
        setState({ status: 'signedOut', left: true })
      },
      giveConsent: async () => {
        await acceptConsent(CONSENT_VERSION)
        await refresh()
      },
      removeAccount: async () => {
        await deleteAccount()
        setState({ status: 'signedOut', left: true })
      },
    }),
    [state, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
