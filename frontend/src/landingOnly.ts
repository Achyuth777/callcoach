/**
 * True in the public preview on Vercel (vercel.json), which has no backend: only the landing page, no sign-in, and
 * every "start" button leads to the instructions for running CallCoach yourself.
 */
export const LANDING_ONLY = import.meta.env.VITE_LANDING_ONLY === 'true'
