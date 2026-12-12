import { useState, type ReactNode } from 'react'
import { AppRoutes } from '../../app/AppRoutes'
import { PageHeading } from '../../components/PageHeading'
import { PhoneNotice } from '../../components/PhoneNotice'
import { ConsentPage } from './ConsentPage'
import { RegisterForm } from './RegisterForm'
import { SignInForm } from './SignInForm'
import { useAuth } from './useAuth'

/**
 * Chooses the screen from the session state: sign in / register, then consent (FR-2), then the app.
 */
export function AuthGate() {
  const { state, refresh } = useAuth()
  const [mode, setMode] = useState<'signIn' | 'register'>('signIn')

  switch (state.status) {
    case 'loading':
      return (
        <CenteredShell>
          <p role="status" className="text-slate-600">
            Loading…
          </p>
        </CenteredShell>
      )
    case 'error':
      return (
        <CenteredShell>
          <div role="alert" className="flex flex-col items-center gap-3 text-center">
            <PageHeading title="CallCoach could not start" className="text-xl" />
            <p className="text-slate-800">{state.message}</p>
            <button type="button" onClick={() => void refresh()} className="text-sm font-medium text-indigo-700 underline">
              Try again
            </button>
          </div>
        </CenteredShell>
      )
    case 'signedOut':
      return (
        <CenteredShell>
          {mode === 'signIn' ? (
            <SignInForm onCreateAccount={() => setMode('register')} />
          ) : (
            <RegisterForm onSignIn={() => setMode('signIn')} />
          )}
        </CenteredShell>
      )
    case 'signedIn':
      return state.user.consentRequired ? (
        <CenteredShell>
          <ConsentPage />
        </CenteredShell>
      ) : (
        <AppRoutes user={state.user} />
      )
  }
}

function CenteredShell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-slate-50 p-6">
      <PhoneNotice />
      <p className="text-2xl font-semibold tracking-tight text-slate-900">CallCoach</p>
      <div className="w-full max-w-md">{children}</div>
    </main>
  )
}
