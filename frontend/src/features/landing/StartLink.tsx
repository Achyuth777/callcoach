import { motion } from 'motion/react'
import { Link } from 'react-router'
import { LANDING_ONLY } from '../../landingOnly'
import { RollingText } from './RollingText'

/** The interview setup. Visitors are asked to sign in first, and then land there. */
const START = '/interviews/new'
const RUN_IT_YOURSELF = 'https://github.com/Achyuth777/callcoach#getting-started-windows'

/** For the link or button around a RollingText. With reduced motion the label stays put (MotionConfig). */
export const ROLLING = { initial: 'rest', animate: 'rest', whileHover: 'hover', whileFocus: 'hover', whileTap: { scale: 0.97 } } as const
const MotionLink = motion.create(Link)

/** The page's main button. Without a backend there is no interview to start, so it says what visitors can do instead. */
export function StartLink({ className, children = 'Start Mock Interview' }: { className: string; children?: string }) {
  if (LANDING_ONLY) return <motion.a href={RUN_IT_YOURSELF} className={className} {...ROLLING}><RollingText>Run it on your computer</RollingText></motion.a>
  return <MotionLink to={START} className={className} {...ROLLING}><RollingText>{children}</RollingText></MotionLink>
}
