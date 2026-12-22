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
    <div className="px-3 pt-3 sm:px-6">
    <p role="note" className="mx-auto max-w-5xl rounded-card bg-ink px-5 py-3 text-center text-sm text-white">
      Demo mode: one 10-minute interview. Create an account to save your progress.{' '}
      <button type="button" disabled={pending} onClick={() => void createAccount()} className="ml-1 rounded-full bg-white px-4 py-1.5 font-semibold text-ink hover:bg-mist disabled:opacity-60">
        Create an account
      </button>
      {failed && <span role="alert"> Could not leave the demo. Please try again.</span>}
    </p>
    </div>
  )
}
