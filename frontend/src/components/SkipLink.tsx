import type { RefObject } from 'react'

/** First stop for the keyboard on every page with a navigation: jumps to the main content (WCAG 2.4.1). */
export function SkipLink({ target }: { target: RefObject<HTMLElement | null> }) {
  return (
    <button type="button" onClick={() => target.current?.focus()}
      className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-indigo-600 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white">
      Skip to content
    </button>
  )
}
