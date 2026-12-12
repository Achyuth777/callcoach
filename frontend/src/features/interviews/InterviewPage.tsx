import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError } from '../../api/client'
import { useResource } from '../../api/useResource'
import { Loading, PageError } from '../../components/LoadState'
import { PageHeading } from '../../components/PageHeading'
import { ConfirmButton } from '../../components/ConfirmButton'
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
          <Link to="/interviews" className="text-sm font-medium text-indigo-700 underline">Back to your interviews</Link>
        </div>
      )
    }
    return <PageError error={resource.error} onRetry={reload} />
  }
  const [interview, transcript] = resource.data
  return (
    <div className="flex flex-col gap-6">
      <Link to="/interviews" className="text-sm text-indigo-700 underline">← Your interviews</Link>
      <Summary interview={interview} />
      <Transcript turns={transcript} />
      <DeleteInterview interview={interview} />
    </div>
  )
}

function Summary({ interview }: { interview: Interview }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageHeading title={`${TYPE_LABELS[interview.type]} interview`} tabTitle={`${TYPE_LABELS[interview.type]} interview, ${interview.targetRole}`} />
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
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
          className="self-start rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          {interview.status === 'CREATED' ? 'Go to the interview room' : 'Rejoin the interview'}
        </Link>
      )}
      {interview.endedAt !== null && (
        <Link to={`/interviews/${interview.id}/report`}
          className="self-start rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
          View your report
        </Link>
      )}
    </section>
  )
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-600">{label}</dt>
      <dd className="font-medium text-slate-900">{value}</dd>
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
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="font-semibold text-slate-900">Delete interview</h2>
      <p className="mt-1 text-sm text-slate-600">
        {live ? 'End the interview before deleting it.' : 'Deletes this interview, its transcript and its feedback. This cannot be undone.'}
      </p>
      {error && <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <ConfirmButton label="Delete interview" question="Delete this interview?" confirmLabel="Yes, delete it"
        disabled={live || pending} onConfirm={() => void remove()} className="mt-4" />
    </section>
  )
}

function capitalise(value: string): string {
  return value.charAt(0) + value.slice(1).toLowerCase()
}
