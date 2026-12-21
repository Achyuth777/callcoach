import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { PageHeading } from '../../components/PageHeading'
import { TextField } from '../../components/TextField'
import { useFocusFirstError } from '../../components/useFocusFirstError'
import { resetPassword } from './authApi'
import { NO_ERRORS, toFormErrors } from './formErrors'
import { useAuth } from './useAuth'

/** Opened from the emailed link, signed in or not. */
export function ResetPasswordForm() {
  const { refresh } = useAuth()
  const { hash } = useLocation()
  const navigate = useNavigate()
  const [token] = useState(() => new URLSearchParams(hash.slice(1)).get('token'))
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState(NO_ERRORS)
  const form = useFocusFirstError(errors)

  // The token is held here now: keep it out of the address bar and the history.
  useEffect(() => {
    if (hash) navigate('/reset-password', { replace: true })
  }, [hash, navigate])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setErrors(NO_ERRORS)
    try {
      await resetPassword(token as string, password)
      await refresh()
      navigate('/login', { replace: true, state: { notice: 'Your password was changed. Please sign in.' } })
    } catch (error) {
      setErrors(toFormErrors(error))
      setPending(false)
    }
  }

  return (
    <form ref={form} aria-label="Choose a new password" onSubmit={handleSubmit} className="flex flex-col gap-5">
      <PageHeading title="Choose a new password" className="font-display text-4xl" />
      {!token && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          Open this page from the link in your email.
        </p>
      )}
      {errors.message && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {errors.message}
        </p>
      )}
      <TextField label="New password" type="password" autoComplete="new-password" required minLength={12} maxLength={72}
        value={password} onChange={setPassword} hint="At least 12 characters." error={errors.fields.password} />
      <button type="submit" disabled={pending || !token} className="rounded-full bg-indigo-600 px-4 py-3.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
        {pending ? 'Saving…' : 'Change password'}
      </button>
      <p className="text-sm text-slate-600">
        <Link to="/forgot-password" className="font-medium text-indigo-700 underline">Ask for a new link</Link>
      </p>
    </form>
  )
}
