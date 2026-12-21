import { cancelFrame, frame, useReducedMotion, type FrameData } from 'motion/react'
import { useEffect } from 'react'
import { GLIDE, JOURNEY } from './timing'

/**
 * Lets the page glide after a turn of the mouse wheel and to in-page links. Touch and keyboard scrolling stay the
 * browser's own. Loaded after the page, and not at all with reduced motion.
 */
export function SmoothScroll() {
  const still = useReducedMotion()
  useEffect(() => {
    if (still) return
    let stop: (() => void) | undefined
    let left = false
    import('lenis').then(({ default: Lenis }) => {
      if (left) return
      const lenis = new Lenis({ lerp: GLIDE, anchors: JOURNEY })
      const tick = ({ timestamp }: FrameData) => lenis.raf(timestamp)
      // A key or a click may move the focus or scroll the page: a glide still under way must not pull it back.
      const settle = () => lenis.reset()
      frame.update(tick, true)
      window.addEventListener('keydown', settle, { capture: true })
      window.addEventListener('pointerdown', settle, { capture: true })
      stop = () => {
        cancelFrame(tick)
        window.removeEventListener('keydown', settle, { capture: true })
        window.removeEventListener('pointerdown', settle, { capture: true })
        lenis.destroy()
      }
    }).catch(() => { /* Without it the page scrolls as usual. */ })
    return () => {
      left = true
      stop?.()
    }
  }, [still])
  return null
}
