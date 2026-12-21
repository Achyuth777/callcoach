import { useState } from 'react'
import { PageHeading } from '../../components/PageHeading'
import { resendVerificationEmail } from './authApi'
import { toFormErrors } from './formErrors'
import { useAuth } from './useAuth'

/** Shown after sign-in until the address is confirmed. */
export function CheckEmailPage({ email }: { email: string }) {
  const { refresh, signOut } = useAuth()
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<void>, done: string | null, failed?: string) {
    setPending(true)
    setStatus(null)
    setError(null)
    try {
      await action()
      setStatus(done)
    } catch (e) {
      setError(failed ?? toFormErrors(e).message)
    }
    setPending(false)
  }

  return (
    <section className="flex flex-col gap-5">
      <PageHeading title="Confirm your email" className="font-display text-3xl" />
      <p className="text-sm text-slate-700">
        We sent a link to <strong className="break-all">{email}</strong>. Open it to continue, and check your spam folder.
      </p>
      <p className="text-sm text-slate-700">Wrong address? Sign out and create the account again with the right one.</p>
      {status && <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">{status}</p>}
      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button type="button" disabled={pending} className="rounded-full bg-indigo-600 px-4 py-3.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        onClick={() => void run(refresh, 'Not confirmed yet. Open the link in the email first.')}>
        I have confirmed it
      </button>
      <div className="flex items-center justify-between gap-3">
        <button type="button" disabled={pending} className="text-sm text-slate-600 underline"
          onClick={() => void run(signOut, null, 'Could not sign out. Please try again.')}>
          Sign out
        </button>
        <button type="button" disabled={pending} className="text-sm font-medium text-indigo-700 underline"
          onClick={() => void run(resendVerificationEmail, 'Sent. It can take a minute to arrive.')}>
          Send it again
        </button>
      </div>
    </section>
  )
}
