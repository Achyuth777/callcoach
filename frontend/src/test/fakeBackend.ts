import { vi } from 'vitest'

export type FakeRoute = (init: RequestInit, url: string) => Response | Promise<Response>

/**
 * Replaces `fetch` with a tiny in-memory backend: routes are keyed by "METHOD /path".
 * Unknown routes answer 404. Returns the mock so tests can inspect calls.
 */
export function fakeBackend(routes: Record<string, FakeRoute>) {
  const mock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = typeof input === 'string' ? input : input.toString()
    const key = `${init.method ?? 'GET'} ${url}`
    const route = routes[key]
    if (!route) return problem(404, 'Not Found', `No fake route for ${key}`)
    return route(init, url)
  })
  vi.stubGlobal('fetch', mock)
  return mock
}

export function problem(status: number, title: string, detail: string, extra: Record<string, unknown> = {}) {
  return Response.json({ status, title, detail, ...extra }, { status, headers: { 'Content-Type': 'application/problem+json' } })
}

export const noContent = () => new Response(null, { status: 204 })

export const csrfRoute: FakeRoute = () => Response.json({ token: 'csrf-1', headerName: 'X-CSRF-TOKEN' })

export function headerOf(init: RequestInit, name: string): string | undefined {
  return (init.headers as Record<string, string> | undefined)?.[name]
}
