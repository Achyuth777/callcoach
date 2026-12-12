import { lazy, Suspense } from 'react'
import { Link, Navigate, Route, Routes } from 'react-router'
import { PageHeading } from '../components/PageHeading'
import { AccountPage } from '../features/account/AccountPage'
import type { Me } from '../features/auth/authApi'
import { HistoryPage } from '../features/history/HistoryPage'
import { InterviewPage } from '../features/interviews/InterviewPage'
import { InterviewRoomPage } from '../features/live/InterviewRoomPage'
import { ProgressPage } from '../features/progress/ProgressPage'
import { ReportPage } from '../features/report/ReportPage'
import { SetupPage } from '../features/setup/SetupPage'
import { AppLayout } from './AppLayout'

// Development only: production builds drop this page and the 3D code it loads.
const AvatarPreviewPage = import.meta.env.DEV
  ? lazy(() => import('../features/avatar/AvatarPreviewPage').then((m) => ({ default: m.AvatarPreviewPage })))
  : null

/** Pages for a signed-in user who has accepted the consent text. */
export function AppRoutes({ user }: { user: Me }) {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Navigate to="/interviews" replace />} />
        <Route path="interviews" element={<HistoryPage />} />
        <Route path="interviews/new" element={<SetupPage />} />
        <Route path="interviews/:id" element={<InterviewPage />} />
        <Route path="interviews/:id/live" element={<InterviewRoomPage />} />
        <Route path="interviews/:id/report" element={<ReportPage />} />
        <Route path="progress" element={<ProgressPage />} />
        <Route path="account" element={<AccountPage user={user} />} />
        {AvatarPreviewPage && (
          <Route path="dev/avatar" element={<Suspense fallback={null}><AvatarPreviewPage /></Suspense>} />
        )}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

function NotFound() {
  return (
    <div className="flex flex-col gap-2">
      <PageHeading title="Page not found" />
      <Link to="/interviews" className="text-sm font-medium text-indigo-700 underline">Go to your interviews</Link>
    </div>
  )
}
