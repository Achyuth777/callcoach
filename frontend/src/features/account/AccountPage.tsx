import { useState } from 'react'
import { BackendStatus } from '../../components/BackendStatus'
import { ConfirmButton } from '../../components/ConfirmButton'
import { PageHeading } from '../../components/PageHeading'
import { CARD, H2 } from '../../components/studio'
import type { Me } from '../auth/authApi'
import { toFormErrors } from '../auth/formErrors'
import { useAuth } from '../auth/useAuth'
import { AiUsage } from './AiUsage'

/** Who you are, backend status, and FR-3 account deletion. */
export function AccountPage({ user }: { user: Me }) {
  const { removeAccount } = useAuth()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setPending(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(toFormErrors(e).message)
      setPending(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className={`${CARD} flex flex-col gap-3`}>
        <PageHeading title="Account" />
        <p className="text-sm text-charcoal">
          Signed in as <strong>{user.displayName}</strong>{user.guest ? ', a demo account that is deleted within a day.' : ` (${user.email})`}
        </p>
        <BackendStatus />
      </section>

      {error && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {user.admin && <AiUsage />}

      {!user.guest && <section className={`${CARD} ring-1 ring-red-200`}>
        <h2 className={`${H2} text-red-800`}>Delete account</h2>
        <p className="mt-1 text-sm text-charcoal">
          Permanently deletes your account, your interviews and your feedback, and signs you out everywhere.
          This cannot be undone.
        </p>
        <ConfirmButton label="Delete my account" question="Delete your account and everything in it?"
          confirmLabel="Yes, delete everything" disabled={pending} onConfirm={() => void run(removeAccount)} className="mt-4" />
      </section>}
    </div>
  )
}
