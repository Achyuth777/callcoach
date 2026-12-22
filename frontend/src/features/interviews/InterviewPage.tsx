import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError } from '../../api/client'
import { useResource } from '../../api/useResource'
import { Loading, PageError } from '../../components/LoadState'
import { PageHeading } from '../../components/PageHeading'
import { ConfirmButton } from '../../components/ConfirmButton'
import { CARD, CHIP, CHIP_ACTIVE, H2, PILL_PRIMARY } from '../../components/studio'
import { toFormErrors } from '../auth/formErrors'
import { deleteInterview, getInterview, getTranscript, type Interview } from './interviewsApi'
import { formatDate, STATUS_LABELS, TYPE_LABELS } from './labels'
import { Transcript } from './Transcript'

/** One interview: its setup, status and transcript (FR-44), and deletion. */
export function InterviewPage() {
  const { id = '' } = useParams()
  const { resource, reload } = useResource(`interview:${id}`, () => Promise.all([getInterview(id), getTranscript(id)]))

  if (resource.status === 'loading') return <Loading />
  if (resource.status === 'error') {
    if (resource.error instanceof ApiError && resource.error.status === 404) {
      return (
        <div className="flex flex-col gap-2">
          <PageHeading title="Interview not found" />
          <Link to="/interviews" className="text-sm font-medium text-ink underline decoration-vivid-orange decoration-2 underline-offset-4">Back to your interviews</Link>
        </div>
      )
    }
    return <PageError error={resource.error} onRetry={reload} />
  }
  const [interview, transcript] = resource.data
  return (
    <div className="flex flex-col gap-6">
      <Link to="/interviews" className="text-sm text-ink underline decoration-vivid-orange decoration-2 underline-offset-4">← Your interviews</Link>
      <Summary interview={interview} />
      <Transcript turns={transcript} />
      <DeleteInterview interview={interview} />
    </div>
  )
}

function Summary({ interview }: { interview: Interview }) {
  return (
    <section className={`${CARD} flex flex-col gap-4 sm:p-8`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageHeading title={`${TYPE_LABELS[interview.type]} interview`} tabTitle={`${TYPE_LABELS[interview.type]} interview, ${interview.targetRole}`} />
        <span className={interview.status === 'IN_PROGRESS' ? CHIP_ACTIVE : CHIP}>
          {STATUS_LABELS[interview.status]}
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
        <Item label="Target role" value={interview.targetRole} />
        <Item label="Seniority" value={capitalise(interview.seniority)} />
        <Item label="Difficulty" value={capitalise(interview.difficulty)} />
        <Item label="Duration" value={`${interview.durationMinutes} min`} />
        <Item label="Interviewer" value={interview.persona.name} />
        <Item label="Created" value={formatDate(interview.createdAt)} />
      </dl>
      {(interview.status === 'CREATED' || interview.status === 'IN_PROGRESS') && (
        <Link to={`/interviews/${interview.id}/live`}
          className={`${PILL_PRIMARY} self-start`}>
          {interview.status === 'CREATED' ? 'Go to the interview room' : 'Rejoin the interview'}
        </Link>
      )}
      {interview.endedAt !== null && (
        <Link to={`/interviews/${interview.id}/report`}
          className={`${PILL_PRIMARY} self-start`}>
          View your report
        </Link>
      )}
    </section>
  )
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-charcoal">{label}</dt>
      <dd className="font-medium text-ink">{value}</dd>
    </div>
  )
}

function DeleteInterview({ interview }: { interview: Interview }) {
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const live = interview.status === 'IN_PROGRESS'

  async function remove() {
    setPending(true)
    setError(null)
    try {
      await deleteInterview(interview.id)
      navigate('/interviews', { replace: true })
    } catch (e) {
      setError(toFormErrors(e).message)
      setPending(false)
    }
  }

  return (
    <section className={CARD}>
      <h2 className={H2}>Delete interview</h2>
      <p className="mt-1 text-sm text-charcoal">
        {live ? 'End the interview before deleting it.' : 'Deletes this interview, its transcript and its feedback. This cannot be undone.'}
      </p>
      {error && <p role="alert" className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <ConfirmButton label="Delete interview" question="Delete this interview?" confirmLabel="Yes, delete it"
        disabled={live || pending} onConfirm={() => void remove()} className="mt-4" />
    </section>
  )
}

function capitalise(value: string): string {
  return value.charAt(0) + value.slice(1).toLowerCase()
}
