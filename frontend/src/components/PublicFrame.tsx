import { Link } from 'react-router'
import { StartLink } from '../features/landing/StartLink'
import { BUTTON_SM, WIDTH } from '../features/landing/styles'
import { LANDING_ONLY } from '../landingOnly'
import { Wordmark } from './Wordmark'

const SECTIONS = [
  { href: '#features', label: 'Features' },
  { href: '#how-it-works', label: 'How It Works' },
  { href: '#scoring', label: 'Scoring' },
  { href: '#faq', label: 'FAQ' },
]
const PANEL = 'pointer-events-auto flex h-16 items-center rounded-card bg-white shadow-float'

/** Floating header of the landing page and the 404 page. Takes no space, so the page's background runs under it. */
export function PublicHeader({ sections = false }: { sections?: boolean }) {
  return (
    <header className="pointer-events-none sticky top-0 z-30 h-0">
      <div className={`${WIDTH} flex items-start justify-between gap-3 pt-5`}>
        <div className={`${PANEL} px-4 sm:px-5`}><Wordmark /></div>
        {sections && (
          <nav aria-label="Sections" className={`${PANEL} px-2 max-lg:hidden`}>
            {SECTIONS.map(({ href, label }) => (
              <a key={href} href={href} className="rounded-[0.9375rem] px-4 py-4 text-[0.9375rem] leading-none text-charcoal transition-colors hover:bg-paper hover:text-ink xl:px-7">{label}</a>
            ))}
          </nav>
        )}
        <nav aria-label="Account" className={`${PANEL} gap-1 px-2.5 ${LANDING_ONLY ? 'max-sm:hidden' : ''}`}>
          {!LANDING_ONLY && <Link to="/login" className="px-3 py-3 text-[0.9375rem] leading-none whitespace-nowrap text-charcoal transition-colors hover:text-ink sm:px-4">Sign in</Link>}
          <StartLink className={`${BUTTON_SM} max-sm:hidden`} />
        </nav>
      </div>
    </header>
  )
}

export function PublicFooter({ sections = false }: { sections?: boolean }) {
  const link = 'inline-block py-1 text-body whitespace-nowrap text-charcoal transition-colors hover:text-ink'
  return (
    <footer className={`${WIDTH} pb-10`}>
      <div className="flex flex-col justify-between gap-10 md:flex-row">
        <div>
          <Wordmark large />
          <p className="mt-6 font-display text-h6 font-semibold">Say it here first</p>
          <p className="mt-2 max-w-md text-body text-charcoal">AI scores are for practice. They don’t predict a hiring decision.</p>
        </div>
        <div className="flex gap-10 sm:gap-24">
          {sections && (
            <nav aria-label="On this page">
              <p className="text-sm">On this page</p>
              <ul className="mt-4 space-y-2">
                {SECTIONS.map(({ href, label }) => <li key={href}><a href={href} className={link}>{label}</a></li>)}
              </ul>
            </nav>
          )}
          <nav aria-label="CallCoach">
            <p className="text-sm">CallCoach</p>
            <ul className="mt-4 space-y-2">
              {!LANDING_ONLY && <li><Link to="/login" className={link}>Sign in</Link></li>}
              {!LANDING_ONLY && <li><Link to="/register" className={link}>Create account</Link></li>}
              <li><a href="https://github.com/Achyuth777/callcoach" className={link}>Source code</a></li>
            </ul>
          </nav>
        </div>
      </div>
      <p className="mt-12 border-t border-ink/10 pt-6 text-body text-charcoal">Free and open source under the MIT licence.</p>
    </footer>
  )
}
