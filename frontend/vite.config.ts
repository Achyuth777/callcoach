import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const backendUrl = process.env.VITE_BACKEND_URL ?? 'http://localhost:8080'

// Only our own files and our own origin: an injected script cannot run or send data elsewhere. The avatar sets styles
// from JavaScript, which needs no exception. Clickjacking protection (frame-ancestors) only works as an HTTP header, so
// whatever serves dist/ must add it.
const CONTENT_SECURITY_POLICY = "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'"

/** Built pages only: the dev server needs inline scripts for hot reloading. */
const contentSecurityPolicy: Plugin = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [{
    tag: 'meta',
    attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
    injectTo: 'head-prepend',
  }],
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), contentSecurityPolicy],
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
})
