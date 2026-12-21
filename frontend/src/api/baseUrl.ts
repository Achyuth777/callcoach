/** The backend's origin when it is hosted apart from the frontend; empty means the page's own origin. */
export const API_BASE_URL: string = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')
