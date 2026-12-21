import { createContext } from 'react'
import type { Me } from './authApi'

export type AuthState =
  | { status: 'loading' }
  /** `left`: the user just signed out or deleted the account, rather than arriving without a session. */
  | { status: 'signedOut'; left?: boolean }
  | { status: 'signedIn'; user: Me }
  | { status: 'error'; message: string }

export type AuthValue = {
  state: AuthState
  refresh: () => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  /** False when the account was created but signing in to it failed. */
  signUp: (email: string, password: string, displayName: string) => Promise<boolean>
  continueAsGuest: () => Promise<void>
  signOut: () => Promise<void>
  giveConsent: () => Promise<void>
  removeAccount: () => Promise<void>
}

export const AuthContext = createContext<AuthValue | null>(null)
