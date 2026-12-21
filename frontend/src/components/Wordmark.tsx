import { useReducedMotion } from 'motion/react'
import { Link, useLocation } from 'react-router'

/** The public pages' logo: a voice signal on a warm disc, and the name. Leads to the landing page, or to its top. */
export function Wordmark({ large = false }: { large?: boolean }) {
  const { pathname } = useLocation()
  const still = useReducedMotion()
  // The router leaves the page where it is when the address stays the same.
  const toTop = () => { if (pathname === '/') window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }) }
  return (
    <Link to="/" onClick={toTop} className={`inline-flex items-center gap-2 rounded-full font-display font-semibold text-ink ${large ? 'text-h3' : 'text-[1.375rem] leading-none'}`}>
      <svg aria-hidden="true" viewBox="0 0 32 32" fill="none" className={large ? 'size-10' : 'size-8'}>
        <circle cx="16" cy="16" r="16" className="fill-vivid-amber" />
        <path d="M8 14v4M12 10v12M16 12.5v7M20 8v16M24 14v4" className="stroke-ink" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      CallCoach
    </Link>
  )
}
