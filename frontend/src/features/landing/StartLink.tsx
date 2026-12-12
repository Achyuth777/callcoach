import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { LANDING_ONLY } from '../../landingOnly'

/** The interview setup. Visitors are asked to sign in first, and then land there. */
const START = '/interviews/new'
const RUN_IT_YOURSELF = 'https://github.com/Achyuth777/callcoach#getting-started-windows'

/** The page's main button. Without a backend there is no interview to start, so it says what visitors can do instead. */
export function StartLink({ className, children = 'Start Mock Interview' }: { className: string; children?: ReactNode }) {
  if (LANDING_ONLY) return <a href={RUN_IT_YOURSELF} className={className}>Run it on your computer</a>
  return <Link to={START} className={className}>{children}</Link>
}
