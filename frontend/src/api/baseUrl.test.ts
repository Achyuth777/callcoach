import { afterEach, describe, expect, it, vi } from 'vitest'

const location = { protocol: 'https:', host: 'app.example.com' } as Location

/** The base URL is read when the modules load, so each case loads them again. */
async function load(baseUrl: string) {
  vi.stubEnv('VITE_API_BASE_URL', baseUrl)
  vi.resetModules()
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json({ status: 'UP' }))
  vi.stubGlobal('fetch', fetchMock)
  const { api } = await import('./client')
  const { fetchBackendHealth } = await import('./health')
  const { liveUrl } = await import('../features/live/liveConnection')
  await api('/auth/me')
  await fetchBackendHealth()
  return { calls: fetchMock.mock.calls, socket: liveUrl('a b', location) }
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('VITE_API_BASE_URL', () => {
  it('keeps requests on the page origin behind a proxy, with the socket on the backend', async () => {
    vi.stubEnv('VITE_API_VIA_PROXY', 'true')
    const { calls, socket } = await load('https://api.example.com')
    expect(calls.map(([url]) => url)).toEqual(['/api/v1/auth/me', '/actuator/health'])
    expect(socket).toBe('wss://api.example.com/api/v1/interviews/a%20b/live')
  })

  it('uses the page origin when unset', async () => {
    const { calls, socket } = await load('')
    expect(calls.map(([url]) => url)).toEqual(['/api/v1/auth/me', '/actuator/health'])
    expect(calls[0][1]?.credentials).toBe('include')
    expect(socket).toBe('wss://app.example.com/api/v1/interviews/a%20b/live')
  })

  it.each([
    ['https://api.example.com/', 'https://api.example.com', 'wss://api.example.com'],
    ['http://localhost:9000', 'http://localhost:9000', 'ws://localhost:9000'],
  ])('sends requests and the socket to %s', async (value, http, ws) => {
    const { calls, socket } = await load(value)
    expect(calls.map(([url]) => url)).toEqual([`${http}/api/v1/auth/me`, `${http}/actuator/health`])
    expect(socket).toBe(`${ws}/api/v1/interviews/a%20b/live`)
  })
})
