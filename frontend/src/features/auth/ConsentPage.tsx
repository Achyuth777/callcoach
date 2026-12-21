import { useId, useState } from 'react'
import { PageHeading } from '../../components/PageHeading'
import { CONSENT_POINTS } from './consentText'
import { toFormErrors } from './formErrors'
import { useAuth } from './useAuth'

/** FR-2: shown after sign-in until the user accepts the current consent text. */
export function ConsentPage() {
  const { giveConsent, signOut } = useAuth()
  const checkboxId = useId()
  const [agreed, setAgreed] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSignOut() {
    setPending(true)
    setError(null)
    try {
      await signOut()
    } catch {
      setError('Could not sign out. Please try again.')
      setPending(false)
    }
  }

  async function handleAgree() {
    setPending(true)
    setError(null)
    try {
      await giveConsent()
    } catch (e) {
      setError(toFormErrors(e).message)
      setPending(false)
    }
  }

  return (
    <section className="flex flex-col gap-5">
      <PageHeading title="Before your first interview" className="font-display text-3xl" />
      <p className="text-sm text-slate-700">CallCoach is free to use. Here is what happens to what you say:</p>
      <ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">
        {CONSENT_POINTS.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex items-start gap-2">
        <input id={checkboxId} type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)}
          className="mt-1 h-4 w-4" />
        <label htmlFor={checkboxId} className="text-sm text-slate-800">
          I have read and agree to the points above.
        </label>
      </div>
      <div className="flex items-center justify-between gap-3">
        <button type="button" disabled={pending} onClick={() => void handleSignOut()} className="text-sm text-slate-600 underline">
          Sign out
        </button>
        <button
          type="button"
          disabled={!agreed || pending}
          onClick={() => void handleAgree()}
          className="rounded-md bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          Agree and continue
        </button>
      </div>
    </section>
  )
}
