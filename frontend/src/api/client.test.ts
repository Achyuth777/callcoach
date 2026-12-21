import { afterEach, describe, expect, it, vi } from 'vitest'
import { csrfRoute, fakeBackend, headerOf, noContent, problem } from '../test/fakeBackend'
import { api, ApiError, onSessionExpired, resetCsrf } from './client'

describe('api client', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    resetCsrf()
  })

  it('sends the CSRF token on state-changing requests and fetches it only once', async () => {
    const seen: (string | undefined)[] = []
    const fetchMock = fakeBackend({
      'GET /api/v1/auth/csrf': csrfRoute,
      'POST /api/v1/things': (init) => {
        seen.push(headerOf(init, 'X-CSRF-TOKEN'))
        return noContent()
      },
    })

    await api('/things', { method: 'POST', body: { a: 1 } })
    await api('/things', { method: 'POST', body: { a: 2 } })

    expect(seen).toEqual(['csrf-1', 'csrf-1'])
    expect(fetchMock.mock.calls.filter(([url]) => url === '/api/v1/auth/csrf')).toHaveLength(1)
  })

  it('does not fetch a CSRF token for GET requests', async () => {
    const fetchMock = fakeBackend({ 'GET /api/v1/things': () => Response.json({ ok: true }) })

    await expect(api('/things')).resolves.toEqual({ ok: true })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('refetches the CSRF token and retries once when the server rejects it', async () => {
    let tokens = 0
    let attempts = 0
    fakeBackend({
      'GET /api/v1/auth/csrf': () => Response.json({ token: `csrf-${++tokens}`, headerName: 'X-CSRF-TOKEN' }),
      'POST /api/v1/things': (init) => {
        attempts++
        return headerOf(init, 'X-CSRF-TOKEN') === 'csrf-2'
          ? noContent()
          : problem(403, 'Invalid CSRF token', 'The request is missing a valid CSRF token.')
      },
    })

    await api('/things', { method: 'POST' })

    expect(attempts).toBe(2)
  })

  it('turns Problem Details into an ApiError with field errors', async () => {
    fakeBackend({
      'GET /api/v1/auth/csrf': csrfRoute,
      'POST /api/v1/things': () =>
        problem(400, 'Invalid request', 'Request validation failed.', {
          errors: [{ field: 'email', message: 'must be a well-formed email address' }],
        }),
    })

    const error = await api('/things', { method: 'POST' }).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(400)
    expect((error as ApiError).fieldErrors).toEqual({ email: 'must be a well-formed email address' })
  })

  it('reports an unreachable backend as a network ApiError', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))

    const error = await api('/things').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(0)
  })

  it('shows the reference of a server error, to find it in the log', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      JSON.stringify({ title: 'Internal server error', detail: 'An unexpected error occurred.' }),
      { status: 500, headers: { 'X-Request-Id': '1a2b3c4d' } },
    )))
    await expect(api('/things')).rejects.toThrow('An unexpected error occurred. Reference: 1a2b3c4d.')
  })

  it("reads the dev server's error page as an unreachable backend", async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })))
    await expect(api('/things')).rejects.toThrow('Check that the backend is running.')
  })

  it('reports an expired session, but not a failed sign-in or the question who is signed in', async () => {
    const refused = () => problem(401, 'Sign-in required', 'Sign in to continue.')
    fakeBackend({
      'GET /api/v1/auth/csrf': csrfRoute,
      'GET /api/v1/auth/me': refused,
      'POST /api/v1/auth/login': refused,
      'GET /api/v1/things': refused,
    })
    const expired = vi.fn()
    const stop = onSessionExpired(expired)

    await expect(api('/auth/me')).rejects.toBeInstanceOf(ApiError)
    await expect(api('/auth/login', { method: 'POST', body: {} })).rejects.toBeInstanceOf(ApiError)
    expect(expired).not.toHaveBeenCalled()
    await expect(api('/things')).rejects.toBeInstanceOf(ApiError)
    expect(expired).toHaveBeenCalledOnce()
    stop()
  })
})
