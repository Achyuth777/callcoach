import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    // TalkingHead loads its lip-sync modules with a relative import() and its audio worklet with
    // new URL(..., import.meta.url). Pre-bundling would break both paths, so serve it as-is.
    exclude: ['@met4citizen/talkinghead'],
  },
  test: {
    environment: 'node',
  },
})
