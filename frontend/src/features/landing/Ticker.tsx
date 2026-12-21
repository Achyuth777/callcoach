import { motion, useAnimationFrame, useInView, useMotionValue, useSpring, wrap } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useResting } from './MotionPause'
import { BRAKE, DRIFT } from './timing'

interface TickerProps {
  /** Together at least half as wide as the ticker: the row is laid out three times. */
  children: ReactNode
  direction?: 'left' | 'right'
}

/** An endless row. It rests under the mouse, off screen, with reduced motion and when the page's motion is paused. */
export function Ticker({ children, direction = 'left' }: TickerProps) {
  const row = useRef<HTMLDivElement>(null)
  const copy = useRef<HTMLDivElement>(null)
  const inView = useInView(row)
  const [hovered, setHovered] = useState(false)
  const resting = useResting() || hovered
  const x = useMotionValue(0)
  const pace = useSpring(resting ? 0 : 1, BRAKE)
  useEffect(() => pace.set(resting ? 0 : 1), [pace, resting])
  useAnimationFrame((_, delta) => {
    const speed = pace.get()
    if (!inView || !copy.current || speed < 0.001) return
    const step = (DRIFT * speed * delta) / 1000
    x.set(wrap(-copy.current.offsetWidth, 0, x.get() + (direction === 'left' ? -step : step)))
  })
  return (
    <div ref={row} onPointerEnter={(e) => setHovered(e.pointerType === 'mouse')} onPointerLeave={() => setHovered(false)}>
      <motion.div style={{ x }} className="flex w-max">
        {[0, 1, 2].map((i) => (
          <div key={i} ref={i === 0 ? copy : undefined} aria-hidden={i > 0 || undefined} className="flex shrink-0 gap-5 pr-5">{children}</div>
        ))}
      </motion.div>
    </div>
  )
}
