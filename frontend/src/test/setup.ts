import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom has no WebGL (and logs "not implemented" for getContext): the room shows no 3D interviewer in tests.
HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext

// jsdom has no layout, so nothing ever scrolls into view.
globalThis.IntersectionObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof IntersectionObserver

// Smooth scrolling needs a real page to measure.
vi.mock('lenis', () => ({ default: class { raf() {} reset() {} destroy() {} } }))

afterEach(() => {
  cleanup()
})

// jsdom can't play films either.
HTMLMediaElement.prototype.play = () => Promise.resolve()
HTMLMediaElement.prototype.pause = () => {}
