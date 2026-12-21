import { Navigate, Outlet, useLocation, type Location } from 'react-router'
import { PageHeading } from '../../components/PageHeading'
import { AuthShell } from './AuthShell'
import { CheckEmailPage } from './CheckEmailPage'
import { ConsentPage } from './ConsentPage'
import { useAuth } from './useAuth'

const HOME = '/interviews'

/** Router state of the sign-in and register pages: where the visitor was going. Never read from the URL, so a link cannot set it. */
interface ReturnState {
  from?: Pick<Location, 'pathname' | 'search' | 'hash'>
}

/** Routes for signed-in users who confirmed their email and accepted the current consent text (FR-2). Visitors sign in first and then return here. */
export function RequireAuth() {
  const { state } = useAuth()
  const { pathname, search, hash } = useLocation()

  switch (state.status) {
    case 'loading':
      return <SessionLoading />
    case 'error':
      return <SessionError message={state.message} />
    case 'signedOut':
      // After "Sign out" the next person on this computer must not be led to the previous one's page.
      if (state.left) return <Navigate to="/" replace />
      return <Navigate to="/login" replace state={{ from: { pathname, search, hash } } satisfies ReturnState} />
    case 'signedIn':
      if (state.user.emailVerificationRequired) return <AuthShell><CheckEmailPage email={state.user.email} /></AuthShell>
      return state.user.consentRequired ? <AuthShell><ConsentPage /></AuthShell> : <Outlet />
  }
}

/** Routes for visitors. Signed-in users go on to the page they asked for, or to their interviews. */
export function GuestOnly({ worksOffline = false }: { worksOffline?: boolean }) {
  const { state } = useAuth()
  const { from } = (useLocation().state ?? {}) as ReturnState

  if (state.status === 'loading') return <SessionLoading />
  if (state.status === 'signedIn') return <Navigate to={from ?? HOME} replace />
  if (state.status === 'error' && !worksOffline) return <SessionError message={state.message} />
  return <Outlet />
}

function SessionLoading() {
  return <AuthShell><p role="status" className="text-center text-slate-600">Loading…</p></AuthShell>
}

function SessionError({ message }: { message: string }) {
  const { refresh } = useAuth()
  return (
    <AuthShell>
      <div role="alert" className="flex flex-col items-start gap-3">
        <PageHeading title="CallCoach could not start" className="font-display text-3xl" />
        <p className="text-slate-800">{message}</p>
        <button type="button" onClick={() => void refresh()} className="font-medium text-indigo-700 underline">
          Try again
        </button>
      </div>
    </AuthShell>
  )
}
