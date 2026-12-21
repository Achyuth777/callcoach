import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '../features/auth/useAuth'

/** Reminds a demo visitor what they have, and offers a real account (which means leaving the demo first). */
export function GuestBanner() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)

  async function createAccount() {
    setPending(true)
    setFailed(false)
    try {
      await signOut()
      navigate('/register')
    } catch {
      setFailed(true)
      setPending(false)
    }
  }

  return (
    <p role="note" className="border-b border-indigo-200 bg-indigo-50 px-6 py-2 text-center text-sm text-indigo-900">
      Demo mode: one 10-minute interview. Create an account to save your progress.{' '}
      <button type="button" disabled={pending} onClick={() => void createAccount()} className="font-medium underline">
        Create an account
      </button>
      {failed && <span role="alert"> Could not leave the demo. Please try again.</span>}
    </p>
  )
}
