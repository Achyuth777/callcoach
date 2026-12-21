import { useRef, useState } from 'react'
import { Link, NavLink, Outlet, useMatch } from 'react-router'
import { PhoneNotice } from '../components/PhoneNotice'
import { SkipLink } from '../components/SkipLink'
import { useAuth } from '../features/auth/useAuth'
import { GuestBanner } from './GuestBanner'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-indigo-50 text-indigo-800' : 'text-slate-700 hover:bg-slate-100'}`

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
  if (live) {
    return (
      <div className="studio studio-dark on-dark min-h-screen">
        <SkipLink target={main} />
        <PhoneNotice />
        <main ref={main} tabIndex={-1} className="outline-none">
          <Outlet context={{ guest }} />
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <SkipLink target={main} />
      <PhoneNotice />
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <Link to="/interviews" className="text-lg font-semibold tracking-tight text-slate-900">CallCoach</Link>
          <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
            <NavLink to="/interviews" end className={navClass}>Interviews</NavLink>
            <NavLink to="/interviews/new" className={navClass}>New interview</NavLink>
            <NavLink to="/progress" className={navClass}>Progress</NavLink>
            <NavLink to="/account" className={navClass}>Account</NavLink>
            <button type="button" disabled={pending} onClick={() => void handleSignOut()}
              className="ml-2 py-1.5 text-sm font-medium text-slate-700 underline">
              Sign out
            </button>
          </nav>
        </div>
      </header>
      {guest && <GuestBanner />}
      <main ref={main} tabIndex={-1} className="mx-auto max-w-3xl p-6 outline-none">
        {signOutFailed && (
          <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            Could not sign out. Please try again.
          </p>
        )}
        <Outlet />
      </main>
    </div>
  )
}
