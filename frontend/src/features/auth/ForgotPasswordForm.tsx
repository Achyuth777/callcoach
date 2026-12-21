import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { PageHeading } from '../../components/PageHeading'
import { TextField } from '../../components/TextField'
import { useFocusFirstError } from '../../components/useFocusFirstError'
import { requestPasswordReset } from './authApi'
import { NO_ERRORS, toFormErrors } from './formErrors'

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('')
  const [pending, setPending] = useState(false)
  const [sent, setSent] = useState(false)
  const [errors, setErrors] = useState(NO_ERRORS)
  const form = useFocusFirstError(errors)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setErrors(NO_ERRORS)
    try {
      await requestPasswordReset(email)
      setSent(true)
    } catch (error) {
      setErrors(toFormErrors(error))
    }
    setPending(false)
  }

  return (
    <form ref={form} aria-label="Forgot password" onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div>
        <PageHeading title="Forgot your password?" className="font-display text-4xl" />
        <p className="mt-2 text-slate-600">We will email you a link to choose a new one.</p>
      </div>
      {sent && (
        <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">
          If that address has an account, a link is on its way. It works for 30 minutes. Check your spam folder too.
        </p>
      )}
      {errors.message && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {errors.message}
        </p>
      )}
      <TextField label="Email" type="email" autoComplete="email" required maxLength={254} value={email}
        onChange={setEmail} error={errors.fields.email} />
      <button type="submit" disabled={pending} className="rounded-full bg-indigo-600 px-4 py-3.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
        {pending ? 'Sending…' : 'Send reset link'}
      </button>
      <p className="text-sm text-slate-600">
        <Link to="/login" className="font-medium text-indigo-700 underline">Back to sign in</Link>
      </p>
    </form>
  )
}
