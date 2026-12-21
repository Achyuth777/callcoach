/**
 * Small fetch wrapper for the backend's JSON API (`/api/v1`).
 *
 * - The session lives in an HttpOnly cookie, sent with every request: same origin (the Vite proxy in development), or
 *   the backend named by `VITE_API_BASE_URL`, which must allow this origin with credentials.
 * - State-changing requests carry the CSRF token from `GET /auth/csrf`. It is fetched once and reset after
 *   login, logout and account deletion, because the server issues a new one then.
 * - Errors arrive as RFC 9457 Problem Details and are thrown as {@link ApiError}.
 */

import { API_BASE_URL } from './baseUrl'

const BASE = `${API_BASE_URL}/api/v1`

export class ApiError extends Error {
  readonly status: number
  readonly title: string
  readonly fieldErrors: Record<string, string>

  constructor(status: number, title: string, detail: string, fieldErrors: Record<string, string> = {}) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.title = title
    this.fieldErrors = fieldErrors
  }
}

type Csrf = { token: string; headerName: string }
let csrf: Csrf | null = null

/** Forget the CSRF token so the next state-changing request fetches a fresh one. */
export function resetCsrf() {
  csrf = null
}

/** A wrong password is a 401 too, and `/auth/me` is how the app asks: neither means a session ran out. */
const NOT_AN_EXPIRY = ['/auth/login', '/auth/me']
let sessionExpired: (() => void) | undefined

/** Calls `listener` when any other request is refused for lack of a session. Returns how to stop. */
export function onSessionExpired(listener: () => void): () => void {
  sessionExpired = listener
  return () => {
    if (sessionExpired === listener) sessionExpired = undefined
  }
}

type Options = { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown }

export async function api<T = void>(path: string, { method = 'GET', body }: Options = {}): Promise<T> {
  const mutating = method !== 'GET'
  let response = await send(path, method, body, mutating)

  if (mutating && response.status === 403 && (await isCsrfRejection(response))) {
    // The session (and its token) may have expired or rotated: get a new token and try once more.
    resetCsrf()
    response = await send(path, method, body, mutating)
  }
  if (response.status === 401 && !NOT_AN_EXPIRY.includes(path)) sessionExpired?.()
  if (!response.ok) throw await toApiError(response)
  const text = await response.text() // empty for 204, and for 202 when work was only queued
  return (text ? JSON.parse(text) : undefined) as T
}

async function send(path: string, method: string, body: unknown, mutating: boolean): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (mutating) {
    const token = await getCsrf()
    headers[token.headerName] = token.token
  }
  try {
    return await fetch(BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'include',
    })
  } catch {
    throw networkError()
  }
}

async function getCsrf(): Promise<Csrf> {
  if (csrf) return csrf
  let response: Response
  try {
    response = await fetch(`${BASE}/auth/csrf`, { headers: { Accept: 'application/json' }, credentials: 'include' })
  } catch {
    throw networkError()
  }
  if (!response.ok) throw await toApiError(response)
  csrf = (await response.json()) as Csrf
  return csrf
}

async function isCsrfRejection(response: Response): Promise<boolean> {
  try {
    const body = (await response.clone().json()) as { title?: unknown }
    return body.title === 'Invalid CSRF token'
  } catch {
    return false
  }
}

type Problem = { title?: string; detail?: string; errors?: { field: string; message: string }[] }

async function toApiError(response: Response): Promise<ApiError> {
  let problem: Problem = {}
  try {
    problem = (await response.json()) as Problem
  } catch {
    // Not from the backend: the dev server's own error page when the backend is down.
    if (response.status >= 500) return networkError()
  }
  const fieldErrors = Object.fromEntries((problem.errors ?? []).map((e) => [e.field, e.message]))
  return new ApiError(
    response.status,
    problem.title ?? response.statusText,
    (problem.detail ?? 'Something went wrong. Please try again.') + reference(response),
    fieldErrors,
  )
}

/** The id of a failed request, to find it in the backend's log. */
function reference(response: Response): string {
  const id = response.headers.get('X-Request-Id')
  return response.status >= 500 && id ? ` Reference: ${id}.` : ''
}

function networkError() {
  return new ApiError(0, 'Network error', 'Cannot reach the server. Check that the backend is running.')
}
