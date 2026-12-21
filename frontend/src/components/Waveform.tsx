import { motion, useReducedMotion } from 'motion/react'

/** Bar heights in percent: shaped like two spoken phrases with a breath between them. */
const PHRASE = [18, 34, 58, 82, 64, 92, 70, 48, 76, 100, 66, 42, 60, 34, 20, 12, 10, 24, 46, 72, 54, 88, 62, 78, 50, 36, 56, 30, 18, 12]

/**
 * A still audio waveform. With `speaking` it moves for under five seconds and then rests, so it never needs a pause
 * button (WCAG 2.2.2); reduced motion keeps it still. Mount it anew (`key`) to speak again.
 */
export function Waveform({ speaking = false, bars = PHRASE.length, repeat = 5, className = '' }: {
  speaking?: boolean
  bars?: number
  /** The live call moves for as long as someone talks. */
  repeat?: number
  className?: string
}) {
  const moving = !useReducedMotion() && speaking
  return (
    <span aria-hidden="true" className={`flex items-center ${bars > PHRASE.length ? '' : 'gap-[3px]'} ${className}`}>
      {Array.from({ length: bars }, (_, i) => PHRASE[i % PHRASE.length]).map((height, i) => (
        <motion.span key={i} className="w-[3px] shrink-0 rounded-full bg-current" style={{ height: `${height}%` }}
          {...(moving && { animate: { scaleY: [1, 0.3] }, transition: { duration: 0.6, delay: ((i * 137) % 600) / 1000, ease: 'easeInOut', repeat, repeatType: 'reverse' } })} />
      ))}
    </span>
  )
}
