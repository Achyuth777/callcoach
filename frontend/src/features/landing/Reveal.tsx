import { motion, type Variants } from 'motion/react'
import { createContext, useContext, type ReactNode } from 'react'
import { ENTER, STEP } from './timing'

const InGroup = createContext(false)
const VIEW = { initial: 'hidden', whileInView: 'shown', viewport: { once: true, amount: 0.2 } } as const
const PART: Variants = {
  hidden: { opacity: 0, y: 20 },
  // A delay here would replace the group's own sequence, so only parts outside a group set one.
  shown: (delay?: number) => ({ opacity: 1, y: 0, transition: delay === undefined ? ENTER : { ...ENTER, delay } }),
}
const GROUP: Variants = { hidden: {}, shown: { transition: { staggerChildren: STEP } } }

interface RevealProps {
  children: ReactNode
  /** Position among its neighbours: later ones start a little later. Inside a RevealGroup the order on the page counts. */
  index?: number
  as?: 'div' | 'li' | 'article'
  className?: string
}

/** Fades and lifts its content in, once, when it scrolls into view. With reduced motion it only fades (MotionConfig). */
export function Reveal({ children, index = 0, as = 'div', className }: RevealProps) {
  const grouped = useContext(InGroup)
  const Tag = motion[as]
  return <Tag className={className} variants={PART} {...(grouped ? {} : { ...VIEW, custom: index * STEP })}>{children}</Tag>
}

/** Brings the `Reveal`s inside it in one after another, in reading order, once the group scrolls into view. */
export function RevealGroup({ children, as = 'div', className }: { children: ReactNode; as?: 'div' | 'ul'; className?: string }) {
  const Tag = motion[as]
  return (
    <InGroup value={true}>
      <Tag className={className} variants={GROUP} {...VIEW}>{children}</Tag>
    </InGroup>
  )
}
