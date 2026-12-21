import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { PageHeading } from '../../components/PageHeading'
import { TextField } from '../../components/TextField'
import { useFocusFirstError } from '../../components/useFocusFirstError'
import { NO_ERRORS, toFormErrors } from './formErrors'
import { GuestButton } from './GuestButton'
import { useAuth } from './useAuth'

export function SignInForm() {
  const { signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState(NO_ERRORS)
  // `notice` is for this visit only; the rest (where to go after signing in) is kept when switching forms.
  const { notice, ...returnState } = (useLocation().state ?? {}) as { notice?: string }
  const form = useFocusFirstError(errors)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setErrors(NO_ERRORS)
    try {
      await signIn(email, password)
    } catch (error) {
      setErrors(toFormErrors(error))
      setPending(false)
    }
  }

  return (
    <form
      ref={form}
      aria-label="Sign in"
      onSubmit={handleSubmit}
      className="flex flex-col gap-5"
    >
      <div>
        <PageHeading title="Sign in" className="font-display text-4xl" />
        <p className="mt-2 text-slate-600">Pick up where you left off.</p>
      </div>
      {notice && (
        <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">
          {notice}
        </p>
      )}
      {errors.message && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {errors.message}
        </p>
      )}
      <TextField label="Email" type="email" autoComplete="email" required value={email} onChange={setEmail}
        error={errors.fields.email} />
      <TextField label="Password" type="password" autoComplete="current-password" required value={password}
        onChange={setPassword} error={errors.fields.password} />
      <Link to="/forgot-password" className="-mt-3 self-end text-sm font-medium text-indigo-700 underline">
        Forgot password?
      </Link>
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-indigo-600 px-4 py-3.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
      <GuestButton label="Continue as Guest"
        className="w-full rounded-full border border-slate-400 px-4 py-3 font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60" />
      <p className="text-sm text-slate-600">
        New here?{' '}
        <Link to="/register" state={returnState} className="font-medium text-indigo-700 underline">Create an account</Link>
      </p>
    </form>
  )
}
