import { useState, type FormEvent } from 'react'
import { PageHeading } from '../../components/PageHeading'
import { TextField } from '../../components/TextField'
import { useFocusFirstError } from '../../components/useFocusFirstError'
import { NO_ERRORS, toFormErrors } from './formErrors'
import { useAuth } from './useAuth'

export function RegisterForm({ onSignIn }: { onSignIn: () => void }) {
  const { signUp } = useAuth()
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState(NO_ERRORS)
  const form = useFocusFirstError(errors)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setErrors(NO_ERRORS)
    try {
      await signUp(email, password, displayName)
    } catch (error) {
      setErrors(toFormErrors(error))
      setPending(false)
    }
  }

  return (
    <form
      ref={form}
      aria-label="Create account"
      onSubmit={handleSubmit}
      className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <PageHeading title="Create your account" className="text-xl" />
      {errors.message && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {errors.message}
        </p>
      )}
      <TextField label="Name" autoComplete="name" required maxLength={60} value={displayName}
        onChange={setDisplayName} error={errors.fields.displayName} />
      <TextField label="Email" type="email" autoComplete="email" required maxLength={254} value={email}
        onChange={setEmail} error={errors.fields.email} />
      <TextField label="Password" type="password" autoComplete="new-password" required minLength={12} maxLength={72}
        value={password} onChange={setPassword} hint="At least 12 characters. A short phrase is easy to remember."
        error={errors.fields.password} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        {pending ? 'Creating account…' : 'Create account'}
      </button>
      <p className="text-sm text-slate-600">
        Already have an account?{' '}
        <button type="button" onClick={onSignIn} className="font-medium text-indigo-700 underline">
          Sign in
        </button>
      </p>
    </form>
  )
}
