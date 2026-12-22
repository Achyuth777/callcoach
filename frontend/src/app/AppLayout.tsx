import { useRef, useState } from 'react'
import { NavLink, Outlet, useMatch } from 'react-router'
import { PhoneNotice } from '../components/PhoneNotice'
import { SkipLink } from '../components/SkipLink'
import { Wordmark } from '../components/Wordmark'
import { useAuth } from '../features/auth/useAuth'
import { GuestBanner } from './GuestBanner'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-[0.9375rem] px-4 py-2.5 text-sm leading-none ${isActive ? 'bg-mist text-ink' : 'text-charcoal hover:text-ink'}`

/** Header and navigation around every signed-in page. */
export function AppLayout() {
  const { signOut, state } = useAuth()
  const [pending, setPending] = useState(false)
  const [signOutFailed, setSignOutFailed] = useState(false)
  const main = useRef<HTMLElement>(null)

  const live = useMatch('/interviews/:id/live')
  const guest = state.status === 'signedIn' && state.user.guest

  async function handleSignOut() {
    setPending(true)
    setSignOutFailed(false)
    try {
      await signOut()
    } catch {
      setSignOutFailed(true)
    } finally {
      setPending(false)
    }
  }

  // The call has the whole screen: no navigation to wander off to, and its own dark top bar.
  // Height is capped to the viewport so the room can pin the dock and scroll the transcript above it.
  if (live) {
    return (
      <div className="studio studio-dark on-dark flex h-dvh flex-col overflow-hidden">
        <SkipLink target={main} />
        <PhoneNotice />
        <main ref={main} tabIndex={-1} className="flex min-h-0 flex-1 flex-col overflow-y-auto outline-none">
          <Outlet context={{ guest }} />
        </main>
      </div>
    )
  }

  return (
    <div className="studio min-h-screen bg-paper text-ink">
      <SkipLink target={main} />
      <PhoneNotice />
      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6 sm:pt-5">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-card bg-white px-4 py-3 shadow-float sm:px-5">
          <Wordmark to="/interviews" />
          <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
            <NavLink to="/interviews" end className={navClass}>Interviews</NavLink>
            <NavLink to="/interviews/new" className={navClass}>New interview</NavLink>
            <NavLink to="/progress" className={navClass}>Progress</NavLink>
            <NavLink to="/account" className={navClass}>Account</NavLink>
            <button type="button" disabled={pending} onClick={() => void handleSignOut()}
              className="ml-1 rounded-full border border-ink/15 px-4 py-2 text-sm text-charcoal hover:bg-mist disabled:opacity-50">
              Sign out
            </button>
          </nav>
        </div>
      </header>
      {guest && <GuestBanner />}
      <main ref={main} tabIndex={-1} className="mx-auto max-w-5xl px-4 pt-8 pb-20 outline-none sm:px-6">
        {signOutFailed && (
          <p role="alert" className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
            Could not sign out. Please try again.
          </p>
        )}
        <Outlet />
      </main>
    </div>
  )
}
