import { motion, useMotionValueEvent, useScroll } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { StartLink } from '../features/landing/StartLink'
import { BUTTON_SM, WIDTH } from '../features/landing/styles'
import { SLIDE } from '../features/landing/timing'
import { LANDING_ONLY } from '../landingOnly'
import { Wordmark } from './Wordmark'

const SECTIONS = [
  { href: '#features', label: 'Features' },
  { href: '#how-it-works', label: 'How It Works' },
  { href: '#scoring', label: 'Scoring' },
  { href: '#faq', label: 'FAQ' },
]
const PANEL = 'pointer-events-auto flex h-16 items-center rounded-card bg-white shadow-float'
/** Pixels scrolled before the header's panels move together. */
const COMPACT_FROM = 400
/** Pixels scrolled one way before the header reacts, so that it doesn't flicker. */
const TURN = 8

/** The link of the section across the middle of the screen, if any. */
function useCurrentSection(on: boolean): string | undefined {
  const [current, setCurrent] = useState<string>()
  useEffect(() => {
    if (!on) return
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        const href = `#${target.id}`
        setCurrent((before) => (isIntersecting ? href : before === href ? undefined : before))
      }
    }, { rootMargin: '-45% 0px -54% 0px' })
    for (const { href } of SECTIONS) {
      const section = document.getElementById(href.slice(1))
      if (section) observer.observe(section)
    }
    return () => observer.disconnect()
  }, [on])
  return current
}

/**
 * Floating header of the landing page and the 404 page. Takes no space, so the page's background runs under it. It
 * slides away while the visitor scrolls down, and returns when they scroll up or reach it with the keyboard.
 */
export function PublicHeader({ sections = false }: { sections?: boolean }) {
  const { scrollY } = useScroll()
  const [compact, setCompact] = useState(false)
  const [away, setAway] = useState(false)
  const header = useRef<HTMLElement>(null)
  /** The furthest point reached in the direction of travel. */
  const turn = useRef(0)
  useMotionValueEvent(scrollY, 'change', (y) => {
    setCompact(sections && y > COMPACT_FROM)
    if (y < 100 || y < turn.current - TURN) setAway(false)
    else if (y > turn.current + TURN) setAway(!header.current?.querySelector(':focus-visible'))
    else return
    turn.current = y
  })
  const current = useCurrentSection(sections)
  const [pointed, setPointed] = useState<string>()
  const marked = pointed ?? current
  return (
    <motion.header ref={header} layoutRoot initial={false} animate={{ y: away ? -100 : 0 }} transition={SLIDE} onFocus={() => setAway(false)} className="pointer-events-none sticky top-0 z-30 h-0">
      <div className={`${WIDTH} flex items-start pt-5 ${compact ? 'justify-between gap-3 lg:justify-center lg:gap-1.5' : 'justify-between gap-3'}`}>
        <motion.div layout="position" transition={SLIDE} className={`${PANEL} px-4 sm:px-5`}><Wordmark /></motion.div>
        {sections && (
          <motion.nav layout="position" transition={SLIDE} aria-label="Sections" onPointerLeave={() => setPointed(undefined)} className={`${PANEL} px-2 max-lg:hidden`}>
            {SECTIONS.map(({ href, label }) => (
              <a key={href} href={href} aria-current={href === current ? 'true' : undefined} onPointerEnter={() => setPointed(href)}
                className="relative isolate rounded-[0.9375rem] px-4 py-4 text-[0.9375rem] leading-none text-charcoal hover:text-ink aria-[current]:text-ink xl:px-7">
                {href === marked && <motion.span layoutId="marked-section" transition={SLIDE} className="absolute inset-0 -z-10 rounded-[0.9375rem] bg-mist" />}
                {label}
              </a>
            ))}
          </motion.nav>
        )}
        <motion.nav layout="position" transition={SLIDE} aria-label="Account" className={`${PANEL} gap-1 px-2.5 ${LANDING_ONLY ? 'max-sm:hidden' : ''}`}>
          {!LANDING_ONLY && <Link to="/login" className="px-3 py-3 text-[0.9375rem] leading-none whitespace-nowrap text-charcoal hover:text-ink sm:px-4">Sign in</Link>}
          <StartLink className={`${BUTTON_SM} max-sm:hidden`} />
        </motion.nav>
      </div>
    </motion.header>
  )
}

export function PublicFooter({ sections = false }: { sections?: boolean }) {
  const link = 'inline-block py-1 text-body whitespace-nowrap text-charcoal hover:text-ink'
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
