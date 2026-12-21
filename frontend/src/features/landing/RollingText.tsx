import { motion } from 'motion/react'
import { HOVER } from './timing'

const ROLL_OVER = { rest: { y: 0 }, hover: { y: '-100%' } }

/** A label that rolls up, followed by its twin, while the `motion` element around it is in its "hover" variant. */
export function RollingText({ children }: { children: string }) {
  return (
    <span className="inline-block [clip-path:inset(0)]">
      <motion.span variants={ROLL_OVER} transition={HOVER} className="relative block">
        {children}
        <span aria-hidden="true" className="absolute inset-x-0 top-full">{children}</span>
      </motion.span>
    </span>
  )
}
