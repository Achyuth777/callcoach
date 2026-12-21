import { api, ApiError, resetCsrf } from '../../api/client'

/** The signed-in user, as returned by `GET /auth/me` (backend `MeResponse`). */
export type Me = {
  id: string
  email: string
  displayName: string
  consentRequired: boolean
  emailVerificationRequired: boolean
  admin: boolean
  /** A demo visitor without an account. */
  guest: boolean
}

/** The current user, or null when there is no valid session. */
export async function fetchMe(): Promise<Me | null> {
  try {
    return await api<Me>('/auth/me')
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export async function register(email: string, password: string, displayName: string): Promise<Me> {
  return api<Me>('/auth/register', { method: 'POST', body: { email, password, displayName } })
}

export async function login(email: string, password: string): Promise<void> {
  await api('/auth/login', { method: 'POST', body: { email, password } })
  resetCsrf() // the server issues a new token after login
}

/** A demo account and its session; someone already signed in keeps their own. */
export async function startGuest(): Promise<void> {
  await api('/auth/guest', { method: 'POST' })
  resetCsrf() // the server issues a new token, as after login
}

export async function logout(): Promise<void> {
  try {
    await api('/auth/logout', { method: 'POST' })
  } finally {
    resetCsrf()
  }
}

/** Answers the same whether or not the address has an account. */
export async function requestPasswordReset(email: string): Promise<void> {
  await api('/auth/password/forgot', { method: 'POST', body: { email } })
}

export async function resetPassword(token: string, password: string): Promise<void> {
  await api('/auth/password/reset', { method: 'POST', body: { token, password } })
  resetCsrf() // every session of the account is gone, perhaps this browser's too
}

export async function resendVerificationEmail(): Promise<void> {
  await api('/me/verification-email', { method: 'POST' })
}

export async function verifyEmail(token: string): Promise<void> {
  await api('/auth/email/verify', { method: 'POST', body: { token } })
}

export async function acceptConsent(consentVersion: string): Promise<void> {
  await api('/me/consent', { method: 'POST', body: { consentVersion } })
}

export async function deleteAccount(): Promise<void> {
  await api('/me', { method: 'DELETE' })
  resetCsrf()
}
