import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useResource } from '../../api/useResource'
import { LoadError, Loading } from '../../components/LoadState'
import { PageHeading } from '../../components/PageHeading'
import { formatDay, INTERVIEW_TYPES, isInterviewType, LEVEL_LABELS, TYPE_LABELS } from '../interviews/labels'
import { getProgress, type FocusArea, type Progress, type ScoredInterview } from './progressApi'
import { TrendChart, type TrendPoint } from './TrendChart'

const asOverall = (score: number) => score.toFixed(1)
const asCriterion = (score: number) => String(score)

/** Score trends per interview type (FR-51) and what to focus on next (FR-52). The type lives in the URL. */
export function ProgressPage() {
  const [params, setParams] = useSearchParams()
  const typeParam = params.get('type')
  const type = isInterviewType(typeParam) ? typeParam : null
  const { resource, reload } = useResource(`progress:${type ?? 'LATEST'}`, () => getProgress(type))
  const shown = type ?? (resource.status === 'ready' ? resource.data.type : null)

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Your progress" />
      <div className="flex items-center gap-2">
        <label htmlFor="progress-type" className="text-sm font-medium text-slate-800">Interview type</label>
        <select id="progress-type" value={shown ?? ''} onChange={(e) => setParams({ type: e.target.value })}
          className="rounded-md border border-slate-500 bg-white px-3 py-1.5 text-sm text-slate-900 shadow-sm">
          {shown === null && <option value="" disabled>Choose a type</option>}
          {INTERVIEW_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
        </select>
      </div>
      {resource.status === 'loading' && <Loading />}
      {resource.status === 'error' && <LoadError error={resource.error} onRetry={reload} />}
      {resource.status === 'ready' && <ProgressView progress={resource.data} />}
    </div>
  )
}

function ProgressView({ progress }: { progress: Progress }) {
  const { interviews, criteria, focusAreas } = progress
  if (interviews.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <p className="text-slate-700">No scored {TYPE_LABELS[progress.type]} interviews yet.</p>
        <Link to="/interviews/new" className="mt-2 inline-block text-sm font-medium text-indigo-700 underline">
          Set up an interview
        </Link>
      </div>
    )
  }
  const overall = interviews.map((interview) => point(interview, interview.overallScore))
  const levels = [...new Set(interviews.map((interview) => interview.seniority))]
  return (
    <>
      {focusAreas.length > 0 && <FocusAreas areas={focusAreas} />}
      <Card title="Overall score">
        <Change points={overall} format={asOverall} />
        <p className="mt-1 mb-5 text-xs text-slate-600">
          {interviews.length === 1
            ? 'One more interview of this type starts a trend.'
            : 'Each point is one interview. Scores vary a little from one to the next, so look at the direction, not small steps.'}
          {levels.length > 1 && ` You practised at different levels (${levels.map((l) => LEVEL_LABELS[l]).join(', ')}), and scores are judged for the level, so they don't compare exactly.`}
        </p>
        <TrendChart label="Overall score over time" points={overall} format={asOverall} />
      </Card>
      <Card title="Score per criterion">
        <div className="mt-4 grid gap-x-8 gap-y-8 sm:grid-cols-2">
          {criteria.map((criterion) => {
            const points = interviews.flatMap((interview) => {
              const score = interview.scores[criterion.key]
              return score === undefined ? [] : [point(interview, score)]
            })
            if (points.length === 0) return null
            return (
              <div key={criterion.key}>
                <h3 className="text-sm font-medium text-slate-900">{criterion.label}</h3>
                <div className="mb-3"><Change points={points} format={asCriterion} small /></div>
                <TrendChart label={`${criterion.label} over time`} points={points} format={asCriterion} small />
              </div>
            )
          })}
        </div>
      </Card>
      <ScoreTable progress={progress} />
    </>
  )
}

function point(interview: ScoredInterview, value: number): TrendPoint {
  return {
    to: `/interviews/${interview.interviewId}/report`,
    date: formatDay(interview.endedAt),
    detail: `${interview.targetRole}, ${LEVEL_LABELS[interview.seniority]}`,
    value,
  }
}

/** "2.6 → 3.8 over 6 interviews". */
function Change({ points, format, small = false }: { points: TrendPoint[]; format: (v: number) => string; small?: boolean }) {
  const first = format(points[0].value)
  const latest = format(points[points.length - 1].value)
  const value = small ? 'text-sm font-medium text-slate-900' : 'text-2xl font-semibold text-slate-900'
  if (points.length === 1) {
    return <p className="text-sm text-slate-600"><span className={value}>{latest}</span> out of 5</p>
  }
  return (
    <p className="text-sm text-slate-600">
      <span className={value}>{first}<span aria-hidden="true"> → </span><span className="sr-only"> to </span>{latest}</span>
      {' '}over {points.length} interviews
    </p>
  )
}

function FocusAreas({ areas }: { areas: FocusArea[] }) {
  const interviews = Math.max(...areas.map((area) => area.interviews))
  return (
    <Card title="Focus areas">
      <p className="mt-1 text-sm text-slate-600">
        Your lowest scores {interviews === 1 ? 'in your last interview' : `on average over your last ${interviews} interviews`} of this type.
      </p>
      <ol className="mt-2 divide-y divide-slate-200">
        {areas.map(({ criterion, averageScore }) => (
          <li key={criterion.key} className="flex items-start justify-between gap-4 py-3">
            <div>
              <p className="text-sm font-medium text-slate-900">{criterion.label}</p>
              <p className="text-xs text-slate-600">{criterion.description}</p>
            </div>
            <p className="shrink-0 text-sm text-slate-600">
              <span className="font-semibold text-slate-900">{averageScore.toFixed(1)}</span> out of 5
            </p>
          </li>
        ))}
      </ol>
    </Card>
  )
}

/** The same numbers as the charts, for reading exactly and for screen readers. */
function ScoreTable({ progress }: { progress: Progress }) {
  const head = 'px-3 py-2 text-left align-bottom font-medium text-slate-700'
  const cell = 'px-3 py-2 tabular-nums text-slate-900'
  return (
    <details className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <summary className="cursor-pointer font-semibold text-slate-900">All scores as a table</summary>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-200">
              <th scope="col" className={head}>Interview</th>
              <th scope="col" className={head}>Level</th>
              <th scope="col" className={head}>Overall</th>
              {progress.criteria.map((criterion) => <th key={criterion.key} scope="col" className={head}>{criterion.label}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {[...progress.interviews].reverse().map((interview) => (
              <tr key={interview.interviewId}>
                <th scope="row" className="px-3 py-2 text-left font-normal">
                  <Link to={`/interviews/${interview.interviewId}/report`} className="whitespace-nowrap font-medium text-indigo-700 underline">
                    {formatDay(interview.endedAt)}
                  </Link>
                  <span className="block text-slate-600">{interview.targetRole}</span>
                </th>
                <td className={cell}>{LEVEL_LABELS[interview.seniority]}</td>
                <td className={cell}>{asOverall(interview.overallScore)}</td>
                {progress.criteria.map((c) => <td key={c.key} className={cell}>{interview.scores[c.key] ?? '–'}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="font-semibold text-slate-900">{title}</h2>
      {children}
    </section>
  )
}
