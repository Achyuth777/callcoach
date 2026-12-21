import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ApiError } from '../../api/client'
import { LANDING_ONLY } from '../../landingOnly'
import { useAuth } from './useAuth'

const SETUP = '/interviews/new'

type Props = { label: string; className: string }

/** Starts a demo without an account and opens the interview setup. The text color comes from around it. */
export function GuestButton(props: Props) {
  return LANDING_ONLY ? null : <StartDemo {...props} /> // the public preview has no backend, and no sign-in
}

function StartDemo({ label, className }: Props) {
  const { continueAsGuest } = useAuth()
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function start() {
    setPending(true)
    setError(null)
    // The public pages send someone who is signed in on to `from`, which would otherwise beat us to the interview list.
    navigate('.', { replace: true, state: { from: { pathname: SETUP, search: '', hash: '' } } })
    try {
      await continueAsGuest()
      navigate(SETUP)
    } catch (e) {
      setError(e instanceof ApiError && e.status === 429
        ? 'All demo places are taken for now. Try again later, or create a free account.'
        : 'Could not start the demo. The server may be waking up: try again in a minute.')
      setPending(false)
    }
  }

  return (
    <span className="flex flex-col items-center gap-2">
      <button type="button" disabled={pending} onClick={() => void start()} className={className}>
        {pending ? 'Starting the demo…' : label}
      </button>
      {error && <span role="alert" className="max-w-xs text-center text-sm font-medium">{error}</span>}
    </span>
  )
}
