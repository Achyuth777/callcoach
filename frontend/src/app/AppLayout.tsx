import { useRef, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { PhoneNotice } from '../components/PhoneNotice'
import { useAuth } from '../features/auth/useAuth'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-indigo-50 text-indigo-800' : 'text-slate-700 hover:bg-slate-100'}`

/** Header and navigation around every signed-in page. */
export function AppLayout() {
  const { signOut } = useAuth()
  const [pending, setPending] = useState(false)
  const main = useRef<HTMLElement>(null)

  async function handleSignOut() {
    setPending(true)
    try {
      await signOut()
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <button type="button" onClick={() => main.current?.focus()}
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-20 focus:rounded-md focus:bg-indigo-600 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white">
        Skip to content
      </button>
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
      <main ref={main} tabIndex={-1} className="mx-auto max-w-3xl p-6 outline-none">
        <Outlet />
      </main>
    </div>
  )
}
