import { BrowserRouter } from 'react-router'
import { AuthProvider } from './features/auth/AuthContext'
import { AuthGate } from './features/auth/AuthGate'

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AuthGate />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
