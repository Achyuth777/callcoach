import { createContext } from 'react'
import type { Me } from './authApi'

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; user: Me }
  | { status: 'error'; message: string }

export type AuthValue = {
  state: AuthState
  refresh: () => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, displayName: string) => Promise<void>
  signOut: () => Promise<void>
  giveConsent: () => Promise<void>
  removeAccount: () => Promise<void>
}

export const AuthContext = createContext<AuthValue | null>(null)
