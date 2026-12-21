import { motion, useReducedMotion } from 'motion/react'
import { DIGIT_STEP, ROLL } from './timing'

/** A whole number whose digits roll up from 0, once, when it scrolls into view. Screen readers get the plain number. */
export function RollingNumber({ value, delay = 0 }: { value: string; delay?: number }) {
  if (useReducedMotion()) return value
  return (
    <>
      <span className="sr-only">{value}</span>
      <motion.span aria-hidden="true" className="whitespace-nowrap" initial="hidden" whileInView="shown" viewport={{ once: true }}>
        {[...value].map((digit, i) => {
          const last = Number(digit)
          // The invisible digit keeps the width and the baseline; the column of digits rolls over it.
          return (
            <span key={i} className="relative inline-block [clip-path:inset(0)]">
              <span className="invisible">{digit}</span>
              <motion.span className="absolute inset-x-0 top-0 text-center" transition={{ ...ROLL, delay: delay + i * DIGIT_STEP }}
                variants={{ hidden: { y: 0, opacity: 0 }, shown: { y: `${(-100 * last) / (last + 1)}%`, opacity: 1 } }}>
                {Array.from({ length: last + 1 }, (_, n) => <span key={n} className="block">{n}</span>)}
              </motion.span>
            </span>
          )
        })}
      </motion.span>
    </>
  )
}
