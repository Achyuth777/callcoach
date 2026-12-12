import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { EASE, STAGGER } from './timing'

interface RevealProps {
  children: ReactNode
  /** Position among its neighbours: later ones start a little later. */
  index?: number
  as?: 'div' | 'li' | 'article'
  className?: string
}

/** Fades and lifts its content in, once, when it scrolls into view. With reduced motion it only fades (MotionConfig). */
export function Reveal({ children, index = 0, as = 'div', className }: RevealProps) {
  const Tag = motion[as]
  return (
    <Tag className={className} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, delay: index * STAGGER, ease: EASE }}>
      {children}
    </Tag>
  )
}
