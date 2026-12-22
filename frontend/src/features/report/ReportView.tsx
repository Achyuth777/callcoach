import type { ReactNode } from 'react'
import { CARD, H2 } from '../../components/studio'
import type { Interview } from '../interviews/interviewsApi'
import { LEVEL_LABELS, turnAnchor } from '../interviews/labels'
import type { Criterion, DeliveryEstimates, QuestionReview, Report } from './reportApi'

const MAX_SCORE = 5

/** A finished report. Evidence quotes link to the transcript on the same page. */
export function ReportView({ report, seniority }: { report: Report; seniority: Interview['seniority'] }) {
  return (
    <>
      <section className="relative overflow-hidden rounded-card bg-ink p-6 text-white shadow-float sm:p-8">
        <div aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(70%_110%_at_100%_0%,#a84408_0%,#240c05_55%,transparent_100%)] opacity-80" />
        <div className="relative">
          <h2 className="text-sm font-medium text-silver">Overall</h2>
          <p className="mt-2">
            <span className="font-display text-7xl leading-none font-semibold">{report.overallScore.toFixed(1)}</span>
            <span className="ml-2 text-lg text-silver">out of {MAX_SCORE}</span>
          </p>
          <p className="mt-2 text-xs text-silver">
            The average of the scores below, judged for a {LEVEL_LABELS[seniority]} role: 3 is adequate, 5 is exemplary.
          </p>
          <p className="mt-5 max-w-prose text-base text-white">{report.summary}</p>
          <p className="mt-5 text-xs text-silver">
            Written by AI from the transcript, for practice. It can be wrong, and it doesn't predict a hiring decision.
          </p>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        {report.strengths.length > 0 && <Card title="What went well"><Points items={report.strengths} /></Card>}
        {report.improvements.length > 0 && <Card title="What to improve"><Points items={report.improvements} /></Card>}
      </div>

      <section className="flex flex-col gap-4">
        <h2 className={H2}>Scores</h2>
        <ul className="grid gap-4 md:grid-cols-2">
          {report.criteria.map((criterion) => <CriterionRow key={criterion.key} criterion={criterion} />)}
        </ul>
      </section>

      {report.questions.length > 0 && (
        <Card title="Question by question">
          <ul className="mt-4 flex flex-col gap-3">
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
    <section className={CARD}>
      <h2 className={H2}>{title}</h2>
      {children}
    </section>
  )
}

function Points({ items }: { items: string[] }) {
  return (
    <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-sm text-charcoal marker:text-vivid-orange">
      {items.map((item, i) => <li key={i}>{item}</li>)}
    </ul>
  )
}

function CriterionRow({ criterion }: { criterion: Criterion }) {
  return (
    <li className={`${CARD} flex flex-col gap-3`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 className="font-display font-semibold text-ink">{criterion.label}</h3>
        <div className="flex items-center gap-3">
          <Meter score={criterion.score} />
          <span className="text-sm font-medium text-ink">{criterion.score} out of {MAX_SCORE}</span>
        </div>
      </div>
      <p className="text-xs text-charcoal">{criterion.description}</p>
      <p className="text-sm text-ink">{criterion.feedback}</p>
      {criterion.evidence.length === 0 ? (
        <p className="text-xs text-charcoal">No quote from your answers backs up this score.</p>
      ) : (
        criterion.evidence.map((evidence, i) => (
          <blockquote key={i} className="border-l-2 border-vivid-orange pl-3 text-sm text-charcoal">
            “{evidence.quote}”{' '}
            <a href={`#${turnAnchor(evidence.turnSeq)}`}
              className="ml-1 inline-block rounded-full bg-mist px-3 py-1 text-xs font-medium whitespace-nowrap text-ink hover:bg-silver/50">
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
    <span aria-hidden="true" className="flex gap-1">
      {Array.from({ length: MAX_SCORE }, (_, i) => (
        <span key={i} className={`h-2 w-6 rounded-full ${i < score ? 'bg-vivid-orange' : 'bg-mist'}`} />
      ))}
    </span>
  )
}

function QuestionRow({ review }: { review: QuestionReview }) {
  return (
    <li className="rounded-2xl bg-paper px-4 py-3">
      <details>
        <summary className="cursor-pointer text-sm font-medium text-ink">{review.question}</summary>
        <div className="mt-3 flex flex-col gap-3 pl-4 text-sm text-charcoal">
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
      <h3 className="text-xs font-medium text-charcoal">{title}</h3>
      {children}
    </div>
  )
}

/** FR-43: always labelled as an estimate, and not part of the score. */
function Delivery({ estimates }: { estimates: DeliveryEstimates | null }) {
  if (!estimates) {
    return (
      <Card title="How you spoke (estimate)">
        <p className="mt-1 text-sm text-charcoal">
          Not available: this needs at least 20 seconds of spoken answers. Typed answers don't count.
        </p>
      </Card>
    )
  }
  const { answersMeasured, wordsPerMinute, fillerWordsPerMinute, longPauses, averageStartDelaySeconds } = estimates
  return (
    <Card title="How you spoke (estimate)">
      <p className="mt-1 text-sm text-charcoal">
        For self-reflection, from {answersMeasured} spoken {answersMeasured === 1 ? 'answer' : 'answers'}. Not part of your score.
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Figure label="Pace" value={String(wordsPerMinute)} unit="words a minute" />
        <Figure label="Filler words" value={fillerWordsPerMinute.toFixed(1)} unit="a minute" />
        <Figure label="Long pauses" value={longPauses === null ? '–' : String(longPauses)}
          unit={longPauses === null ? 'not measured' : 'of 2 s or more'} />
        <Figure label="Before answering" value={averageStartDelaySeconds.toFixed(1)} unit="seconds on average" />
      </dl>
      <ul className="mt-4 flex list-disc flex-col gap-1 pl-5 text-xs text-charcoal marker:text-vivid-orange">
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
    <div className="rounded-chip bg-paper p-4">
      <dt className="text-xs text-charcoal">{label}</dt>
      <dd>
        <span className="block font-display text-3xl font-semibold text-ink">{value}</span>
        <span className="text-xs text-charcoal">{unit}</span>
      </dd>
    </div>
  )
}
