import { MotionConfig } from 'motion/react'
import { Link } from 'react-router'
import { PageHeading } from '../components/PageHeading'
import { PublicFooter, PublicHeader } from '../components/PublicFrame'
import { BUTTON } from '../features/landing/styles'

export function NotFoundPage() {
  return (
    <MotionConfig reducedMotion="user">
    <div className="studio flex min-h-screen flex-col">
      <PublicHeader />
      <main className="flex flex-1 flex-col items-center px-6 pt-40 pb-28 text-center">
        <p aria-hidden="true" className="not-found-number font-display text-[7rem] leading-none font-medium sm:text-[10rem]">404</p>
        <PageHeading title="Page not found" className="mt-10 font-display text-h3" />
        <p className="mt-2.5 text-body text-charcoal">The page you are looking for doesn’t exist or has been moved.</p>
        <Link to="/" className={`${BUTTON} mt-7.5`}>Back to home</Link>
      </main>
      <PublicFooter />
    </div>
    </MotionConfig>
  )
}
