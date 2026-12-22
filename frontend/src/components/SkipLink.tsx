import type { RefObject } from 'react'

/** First stop for the keyboard on every page with a navigation: jumps to the main content (WCAG 2.4.1). */
export function SkipLink({ target }: { target: RefObject<HTMLElement | null> }) {
  return (
    <button type="button" onClick={() => target.current?.focus()}
      className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-5 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white">
      Skip to content
    </button>
  )
}
