import { API_BASE_URL } from './baseUrl'

export type BackendHealth = 'up' | 'down' | 'unreachable'

/**
 * Asks the backend whether it (and its database) is healthy.
 * The actuator returns {"status": "UP"} with 200, or {"status": "DOWN"} with 503.
 */
export async function fetchBackendHealth(signal?: AbortSignal): Promise<BackendHealth> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}/actuator/health`, { signal, headers: { Accept: 'application/json' } })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    return 'unreachable'
  }

  try {
    const body: unknown = await response.json()
    const status = (body as { status?: unknown } | null)?.status
    return status === 'UP' ? 'up' : 'down'
  } catch {
    // A non-JSON reply (e.g. the dev proxy's error page when the backend is stopped).
    return 'unreachable'
  }
}
