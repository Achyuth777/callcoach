const hosted = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')

/**
 * Where REST requests go. Empty means the page's own origin. With `VITE_API_VIA_PROXY`, the frontend's host forwards
 * them to the backend (vercel.json), so that the session cookie is first-party: browsers such as Safari, and every
 * browser on an iPhone, block it otherwise.
 */
export const API_BASE_URL: string = import.meta.env.VITE_API_VIA_PROXY === 'true' ? '' : hosted

/** Where the live interview socket goes: always the backend itself, as such a proxy does not forward WebSockets. */
export const LIVE_BASE_URL: string = hosted
