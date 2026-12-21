import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

const backendUrl = process.env.VITE_BACKEND_URL ?? 'http://localhost:8080'

// Only our own files and our own origin: an injected script cannot run or send data elsewhere. `blob:` is for the
// textures packed inside the avatar models, which the 3D loader reads back through addresses it makes itself. A backend
// on another origin (VITE_API_BASE_URL) is added to connect-src, for both its requests and its WebSocket. Clickjacking
// protection (frame-ancestors) only works as an HTTP header, so whatever serves dist/ must add it.
function contentSecurityPolicyFor(apiBaseUrl: string): string {
  const api = apiBaseUrl ? new URL(apiBaseUrl).origin : ''
  const connect = ["'self'", 'blob:', ...(api ? [api, api.replace(/^http/, 'ws')] : [])].join(' ')
  return `default-src 'self'; img-src 'self' blob:; connect-src ${connect}; object-src 'none'; base-uri 'none'; form-action 'self'`
}

/** Built pages only: the dev server needs inline scripts for hot reloading. */
const contentSecurityPolicy = (apiBaseUrl: string): Plugin => ({
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [{
    tag: 'meta',
    attrs: { 'http-equiv': 'Content-Security-Policy', content: contentSecurityPolicyFor(apiBaseUrl) },
    injectTo: 'head-prepend',
  }],
})

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // loadEnv, so that the policy sees the same value as the app, whether it comes from the shell or a .env file.
  plugins: [react(), tailwindcss(), contentSecurityPolicy(loadEnv(mode, process.cwd()).VITE_API_BASE_URL ?? '')],
  // Never inline fonts or images as data: URLs: the Content Security Policy above only allows our own files.
  build: { assetsInlineLimit: 0 },
  server: {
    // In development the browser only talks to Vite; Vite forwards API calls to the backend.
    // Same-origin requests mean no CORS configuration and no backend URL baked into the bundle.
    proxy: {
      // ws: true also forwards the live interview socket (/api/v1/interviews/{id}/live).
      '/api': { target: backendUrl, ws: true },
      '/actuator': backendUrl,
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
}))
