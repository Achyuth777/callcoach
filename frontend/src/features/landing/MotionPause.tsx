import { useReducedMotion } from 'motion/react'
import { createContext, useContext, useState, type ReactNode } from 'react'

const Paused = createContext(false)

/** Whether whatever moves by itself has to rest: the visitor paused it, or prefers reduced motion. */
export function useResting(): boolean {
  const paused = useContext(Paused)
  return !!useReducedMotion() || paused
}

/** One button, always in reach, that stops everything on the page that keeps moving by itself (WCAG 2.2.2). */
export function MotionPause({ children }: { children: ReactNode }) {
  const [paused, setPaused] = useState(false)
  const still = useReducedMotion()
  return (
    <Paused value={paused}>
      {children}
      {!still && (
        <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? 'Play the page’s motion' : 'Pause the page’s motion'}
          className="fixed right-4 bottom-4 z-30 grid size-11 cursor-pointer place-items-center rounded-full border border-ink/10 bg-white text-ink shadow-float">
          <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3.5" fill="currentColor"><path d={paused ? 'M2 1l9 5-9 5Z' : 'M2 1h3v10H2ZM7 1h3v10H7Z'} /></svg>
        </button>
      )}
    </Paused>
  )
}
