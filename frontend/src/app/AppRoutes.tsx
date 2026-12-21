import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { AccountPage } from '../features/account/AccountPage'
import { GuestOnly, RequireAuth } from '../features/auth/AuthGate'
import { AuthShell } from '../features/auth/AuthShell'
import { ForgotPasswordForm } from '../features/auth/ForgotPasswordForm'
import { RegisterForm } from '../features/auth/RegisterForm'
import { ResetPasswordForm } from '../features/auth/ResetPasswordForm'
import { SignInForm } from '../features/auth/SignInForm'
import { useAuth } from '../features/auth/useAuth'
import { VerifyEmailPage } from '../features/auth/VerifyEmailPage'
import { HistoryPage } from '../features/history/HistoryPage'
import { InterviewPage } from '../features/interviews/InterviewPage'
import { LandingPage } from '../features/landing/LandingPage'
import { InterviewRoomPage } from '../features/live/InterviewRoomPage'
import { ProgressPage } from '../features/progress/ProgressPage'
import { ReportPage } from '../features/report/ReportPage'
import { SetupPage } from '../features/setup/SetupPage'
import { AppLayout } from './AppLayout'
import { NotFoundPage } from './NotFoundPage'

// Development only: production builds drop this page and the 3D code it loads.
const AvatarPreviewPage = import.meta.env.DEV
  ? lazy(() => import('../features/avatar/AvatarPreviewPage').then((m) => ({ default: m.AvatarPreviewPage })))
  : null

/** Every address of the site: the public pages, and the app behind RequireAuth. */
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<GuestOnly worksOffline />}>
        <Route index element={<LandingPage />} />
      </Route>
      <Route element={<GuestOnly />}>
        <Route path="login" element={<AuthShell aside><SignInForm /></AuthShell>} />
        <Route path="register" element={<AuthShell aside><RegisterForm /></AuthShell>} />
        <Route path="forgot-password" element={<AuthShell aside><ForgotPasswordForm /></AuthShell>} />
      </Route>
      <Route path="reset-password" element={<AuthShell aside><ResetPasswordForm /></AuthShell>} />
      <Route path="verify-email" element={<AuthShell aside><VerifyEmailPage /></AuthShell>} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route path="interviews" element={<HistoryPage />} />
          <Route path="interviews/new" element={<Setup />} />
          <Route path="interviews/:id" element={<InterviewPage />} />
          <Route path="interviews/:id/live" element={<InterviewRoomPage />} />
          <Route path="interviews/:id/report" element={<ReportPage />} />
          <Route path="progress" element={<ProgressPage />} />
          <Route path="account" element={<Account />} />
          {AvatarPreviewPage && (
            <Route path="dev/avatar" element={<Suspense fallback={null}><AvatarPreviewPage /></Suspense>} />
          )}
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

function Setup() {
  const { state } = useAuth()
  return <SetupPage guest={state.status === 'signedIn' && state.user.guest} />
}

function Account() {
  const { state } = useAuth()
  return state.status === 'signedIn' ? <AccountPage user={state.user} /> : null
}
