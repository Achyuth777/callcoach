import { BrowserRouter, Route, Routes } from 'react-router'
import { AppRoutes } from './app/AppRoutes'
import { NotFoundPage } from './app/NotFoundPage'
import { AuthProvider } from './features/auth/AuthContext'
import { LandingPage } from './features/landing/LandingPage'
import { LANDING_ONLY } from './landingOnly'

function App() {
  if (LANDING_ONLY) {
    return (
      <BrowserRouter>
        <Routes>
          <Route index element={<LandingPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    )
  }
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
