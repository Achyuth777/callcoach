import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { PageHeading } from '../../components/PageHeading'
import { verifyEmail } from './authApi'
import { toFormErrors } from './formErrors'
import { useAuth } from './useAuth'

/**
 * Opened from the emailed link, signed in or not. Confirming takes a click, so that a mail scanner which only opens
 * the link does not use it up.
 */
export function VerifyEmailPage() {
  const { refresh } = useAuth()
  const { hash } = useLocation()
  const navigate = useNavigate()
  const [token] = useState(() => new URLSearchParams(hash.slice(1)).get('token'))
  const [pending, setPending] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // The token is held here now: keep it out of the address bar and the history.
  useEffect(() => {
    if (hash) navigate('/verify-email', { replace: true })
  }, [hash, navigate])

  async function handleConfirm() {
    setPending(true)
    setError(null)
    try {
      await verifyEmail(token as string)
      await refresh()
      setDone(true)
    } catch (e) {
      setError(toFormErrors(e).message)
    }
    setPending(false)
  }

  return (
    <section className="flex flex-col gap-5">
      <PageHeading title="Confirm your email" className="font-display text-4xl" />
      {!token && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          Open this page from the link in your email.
        </p>
      )}
      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {done ? (
        <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">Your email is confirmed.</p>
      ) : (
        <button type="button" disabled={pending || !token} onClick={() => void handleConfirm()}
          className="rounded-full bg-indigo-600 px-4 py-3.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
          {pending ? 'Confirming…' : 'Confirm my email'}
        </button>
      )}
      <p className="text-sm text-slate-600">
        <Link to="/interviews" className="font-medium text-indigo-700 underline">Continue to CallCoach</Link>
      </p>
    </section>
  )
}
