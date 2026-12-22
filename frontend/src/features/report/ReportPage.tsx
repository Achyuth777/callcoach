import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../../api/client'
import { useResource } from '../../api/useResource'
import { LoadError, Loading, PageError } from '../../components/LoadState'
import { PageHeading } from '../../components/PageHeading'
import { CARD, PILL_PRIMARY, PILL_SECONDARY } from '../../components/studio'
import { toFormErrors } from '../auth/formErrors'
import { getInterview, getTranscript, type Interview } from '../interviews/interviewsApi'
import { formatDate, TYPE_LABELS } from '../interviews/labels'
import { Transcript } from '../interviews/Transcript'
import { ReportView } from './ReportView'
import { retryEvaluation, type Evaluation as EvaluationData } from './reportApi'
import { useEvaluation } from './useEvaluation'

/** The report of one interview (FR-40 to FR-45), from "being prepared" to the scores, with the transcript below. */
export function ReportPage() {
  const { id = '' } = useParams()
  const { resource, reload } = useResource(`report:${id}`, () => Promise.all([getInterview(id), getTranscript(id)]))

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
      <Link to={`/interviews/${interview.id}`} className="text-sm text-ink underline decoration-vivid-orange decoration-2 underline-offset-4">← Interview details</Link>
      <header className="flex flex-col gap-1">
        <PageHeading title={`${TYPE_LABELS[interview.type]} interview report`} tabTitle={`Report: ${TYPE_LABELS[interview.type]} interview, ${interview.targetRole}`} />
        <p className="text-sm text-charcoal">
          {interview.targetRole} · {formatDate(interview.startedAt ?? interview.createdAt)} · with {interview.persona.name}
        </p>
      </header>
      <Evaluation interview={interview} />
      <Transcript turns={transcript} />
      <div className="flex flex-wrap gap-3">
        <Link to="/interviews/new" className={PILL_PRIMARY}>Practise again</Link>
        <Link to="/progress" className={PILL_SECONDARY}>See your progress</Link>
      </div>
    </div>
  )
}

function Evaluation({ interview }: { interview: Interview }) {
  const { state, reload } = useEvaluation(interview.id)

  if (state.status === 'loading') return <Loading label="Loading your report…" />
  if (state.status === 'error') return <LoadError error={state.error} onRetry={reload} />
  if (state.status === 'none') {
    const ended = interview.status !== 'CREATED' && interview.status !== 'IN_PROGRESS'
    return (
      <Message title="No report">
        {ended ? 'This interview has no report. Reports are made for interviews that ended after this feature was added.'
          : 'The report is made when the interview ends.'}
      </Message>
    )
  }
  const { evaluation, slow } = state
  if (evaluation.status === 'NOT_ENOUGH_TO_EVALUATE') {
    return (
      <Message title="Not enough to evaluate">
        Your answers were too short for a fair score. Longer answers, with examples, give you a full report.{' '}
        <Link to="/interviews/new" className="font-medium text-ink underline decoration-vivid-orange decoration-2 underline-offset-4">Set up another interview</Link>
      </Message>
    )
  }
  if (evaluation.status === 'FAILED') return <Failed interviewId={interview.id} onRetried={reload} />
  return (
    <>
      {/* Stays in place from waiting to ready, so that the change is announced. */}
      <div role="status">
        {evaluation.report ? <p className="sr-only">Your report is ready.</p> : <Waiting evaluation={evaluation} slow={slow} />}
      </div>
      {evaluation.report && <ReportView report={evaluation.report} seniority={interview.seniority} />}
    </>
  )
}

function Waiting({ evaluation, slow }: { evaluation: EvaluationData; slow: boolean }) {
  return (
    <Message title="Your report is being prepared">
      {evaluation.waitingUntil
        ? `Today's free AI quota is used up, so your report has to wait. It will be made automatically after ${formatDate(evaluation.waitingUntil)}. Your interview and transcript are safe, and you can leave this page.`
        : slow
        ? "This is taking longer than usual. We keep trying automatically, and you can leave this page: the report will be here when it's ready."
        : 'This can take a minute. The page updates by itself.'}
    </Message>
  )
}

function Failed({ interviewId, onRetried }: { interviewId: string; onRetried: () => void }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function retry() {
    setPending(true)
    setError(null)
    try {
      await retryEvaluation(interviewId)
      onRetried()
    } catch (e) {
      // 409: it was retried already, for example in another tab. Show where it stands.
      if (e instanceof ApiError && e.status === 409) onRetried()
      else {
        setError(toFormErrors(e).message)
        setPending(false)
      }
    }
  }

  return (
    <Message title="The report could not be made">
      <p>Something went wrong while scoring your answers. Your interview and transcript are safe.</p>
      {error && <p role="alert" className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-red-700">{error}</p>}
      <button type="button" disabled={pending} onClick={() => void retry()}
        className={`${PILL_PRIMARY} mt-5`}>
        Try again
      </button>
    </Message>
  )
}

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={`${CARD} sm:p-8`}>
      <h2 className="font-display text-h6 font-semibold text-ink">{title}</h2>
      <div className="mt-2 text-sm text-charcoal">{children}</div>
    </section>
  )
}
