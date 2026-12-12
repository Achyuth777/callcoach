import type { ReactNode } from 'react'
import type { Interview } from '../interviews/interviewsApi'
import { LEVEL_LABELS, turnAnchor } from '../interviews/labels'
import type { Criterion, DeliveryEstimates, QuestionReview, Report } from './reportApi'

const MAX_SCORE = 5

/** A finished report. Evidence quotes link to the transcript on the same page. */
export function ReportView({ report, seniority }: { report: Report; seniority: Interview['seniority'] }) {
  return (
    <>
      <Card title="Overall">
        <p className="mt-2 text-slate-900">
          <span className="text-5xl font-semibold">{report.overallScore.toFixed(1)}</span>
          <span className="ml-2 text-lg text-slate-600">out of {MAX_SCORE}</span>
        </p>
        <p className="mt-1 text-xs text-slate-600">
          The average of the scores below, judged for a {LEVEL_LABELS[seniority]} role: 3 is adequate, 5 is exemplary.
        </p>
        <p className="mt-4 text-sm text-slate-800">{report.summary}</p>
        <p className="mt-4 text-xs text-slate-600">
          Written by AI from the transcript, for practice. It can be wrong, and it doesn't predict a hiring decision.
        </p>
      </Card>

      <div className="grid gap-6 sm:grid-cols-2">
        {report.strengths.length > 0 && <Card title="What went well"><Points items={report.strengths} /></Card>}
        {report.improvements.length > 0 && <Card title="What to improve"><Points items={report.improvements} /></Card>}
      </div>

      <Card title="Scores">
        <ul className="mt-2 divide-y divide-slate-200">
          {report.criteria.map((criterion) => <CriterionRow key={criterion.key} criterion={criterion} />)}
        </ul>
      </Card>

      {report.questions.length > 0 && (
        <Card title="Question by question">
          <ul className="mt-2 divide-y divide-slate-200">
            {report.questions.map((question, i) => <QuestionRow key={i} review={question} />)}
          </ul>
        </Card>
      )}

      <Delivery estimates={report.deliveryEstimates} />
    </>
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

function Points({ items }: { items: string[] }) {
  return (
    <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-sm text-slate-700">
      {items.map((item, i) => <li key={i}>{item}</li>)}
    </ul>
  )
}

function CriterionRow({ criterion }: { criterion: Criterion }) {
  return (
    <li className="flex flex-col gap-2 py-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h3 className="text-sm font-medium text-slate-900">{criterion.label}</h3>
        <div className="flex items-center gap-3">
          <Meter score={criterion.score} />
          <span className="text-sm font-medium text-slate-900">{criterion.score} out of {MAX_SCORE}</span>
        </div>
      </div>
      <p className="text-xs text-slate-600">{criterion.description}</p>
      <p className="text-sm text-slate-800">{criterion.feedback}</p>
      {criterion.evidence.length === 0 ? (
        <p className="text-xs text-slate-600">No quote from your answers backs up this score.</p>
      ) : (
        criterion.evidence.map((evidence, i) => (
          <blockquote key={i} className="border-l-2 border-indigo-200 pl-3 text-sm text-slate-700">
            “{evidence.quote}”{' '}
            <a href={`#${turnAnchor(evidence.turnSeq)}`} className="whitespace-nowrap text-xs font-medium text-indigo-700 underline">
              See in transcript
            </a>
          </blockquote>
        ))
      )}
    </li>
  )
}

/** Decorative: the score is always written next to it. One hue, because a low score is not an error. */
function Meter({ score }: { score: number }) {
  return (
    <span aria-hidden="true" className="flex gap-0.5">
      {Array.from({ length: MAX_SCORE }, (_, i) => (
        <span key={i} className={`h-2 w-6 first:rounded-l last:rounded-r ${i < score ? 'bg-indigo-600' : 'bg-indigo-100'}`} />
      ))}
    </span>
  )
}

function QuestionRow({ review }: { review: QuestionReview }) {
  return (
    <li className="py-3">
      <details>
        <summary className="cursor-pointer text-sm font-medium text-slate-900">{review.question}</summary>
        <div className="mt-3 flex flex-col gap-3 pl-4 text-sm text-slate-700">
          <Part title="Your answer"><p>{review.answerSummary}</p></Part>
          {review.strongPoints.length > 0 && <Part title="Strong points"><Points items={review.strongPoints} /></Part>}
          {review.missingPoints.length > 0 && <Part title="Missing"><Points items={review.missingPoints} /></Part>}
          <Part title="A stronger answer"><p className="whitespace-pre-line">{review.strongerAnswerOutline}</p></Part>
        </div>
      </details>
    </li>
  )
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="text-xs font-medium text-slate-600">{title}</h3>
      {children}
    </div>
  )
}

/** FR-43: always labelled as an estimate, and not part of the score. */
function Delivery({ estimates }: { estimates: DeliveryEstimates | null }) {
  if (!estimates) {
    return (
      <Card title="How you spoke (estimate)">
        <p className="mt-1 text-sm text-slate-600">
          Not available: this needs at least 20 seconds of spoken answers. Typed answers don't count.
        </p>
      </Card>
    )
  }
  const { answersMeasured, wordsPerMinute, fillerWordsPerMinute, longPauses, averageStartDelaySeconds } = estimates
  return (
    <Card title="How you spoke (estimate)">
      <p className="mt-1 text-sm text-slate-600">
        For self-reflection, from {answersMeasured} spoken {answersMeasured === 1 ? 'answer' : 'answers'}. Not part of your score.
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        <Figure label="Pace" value={String(wordsPerMinute)} unit="words a minute" />
        <Figure label="Filler words" value={fillerWordsPerMinute.toFixed(1)} unit="a minute" />
        <Figure label="Long pauses" value={longPauses === null ? '–' : String(longPauses)}
          unit={longPauses === null ? 'not measured' : 'of 2 s or more'} />
        <Figure label="Before answering" value={averageStartDelaySeconds.toFixed(1)} unit="seconds on average" />
      </dl>
      <ul className="mt-4 flex list-disc flex-col gap-1 pl-5 text-xs text-slate-600">
        <li>Conversation is often around 120 to 160 words a minute.</li>
        <li>Browsers often leave out "um" and "uh", so the real number of filler words is probably higher.</li>
        {longPauses === null && (
          <li>To measure long pauses, set "Pause that ends your answer" to 2.5 s or more before you start.</li>
        )}
      </ul>
    </Card>
  )
}

function Figure({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-600">{label}</dt>
      <dd>
        <span className="block text-2xl font-semibold text-slate-900">{value}</span>
        <span className="text-xs text-slate-600">{unit}</span>
      </dd>
    </div>
  )
}
