import { motion, useReducedMotion } from 'motion/react'
import { TREND } from './content'
import { Reveal, RevealGroup } from './Reveal'
import { CardText, Label } from './parts'
import reportScores from './report-scores.webp'
import { H2, SECTION } from './styles'
import { FILL } from './timing'

export function Scoring() {
  return (
    <section id="scoring" aria-labelledby="scoring-title" className={SECTION}>
      <RevealGroup className="flex flex-col items-center text-center">
        <Reveal><Label>Scores with evidence</Label></Reveal>
        <Reveal className="mt-4 max-w-2xl"><h2 id="scoring-title" className={H2}>Feedback that quotes you, word for word</h2></Reveal>
        {/* Slightly darker than the vivid orange, for a contrast above 3:1. */}
        <Reveal><p className="relative mt-4 font-display text-[6rem] leading-none font-medium text-[#e64400] sm:text-[7.5rem]">
          1–5
          <span className="absolute -bottom-7 left-1/4 rotate-6 sm:left-1/2 rounded-full bg-white px-5 py-2 font-body text-base leading-normal whitespace-nowrap text-ink shadow-float">for every criterion</span>
        </p></Reveal>
      </RevealGroup>
      <Reveal className="mt-18"><figure>
        <div className="mx-auto max-h-120 max-w-4xl overflow-hidden rounded-t-card bg-white px-4 pt-4 shadow-float [mask-image:linear-gradient(#000_75%,transparent)] sm:px-8 sm:pt-6">
          <img src={reportScores} width={1432} height={1200} loading="lazy" className="w-full"
            alt="Part of a behavioural report. Structure, Specificity and ownership, and Impact and results each have a score out of 5, a comment, and quotes from the answers with a link to the transcript." />
        </div>
        <figcaption className="mx-auto mt-2 max-w-xl text-center text-body text-charcoal">
          From a test interview. Every quote links to the answer it came from, and a quote you never said is removed.
        </figcaption>
      </figure></Reveal>
      <div className="mt-16 grid gap-7.5 md:grid-cols-2">
        <Reveal className="grid"><DeliveryCard /></Reveal>
        <Reveal index={1} className="grid"><ProgressCard /></Reveal>
      </div>
    </section>
  )
}

const DELIVERY = [
  { value: '132', label: 'words a minute' },
  { value: '2.1', label: 'filler words a minute' },
  { value: '3', label: 'long pauses' },
]

function DeliveryCard() {
  return (
    <article className="flex flex-col justify-between gap-10 rounded-card bg-[linear-gradient(170deg,#131515_0%,#4a4039_55%,#1b1917_100%)] p-6 sm:p-10">
      <CardText dark title="How you spoke, without a verdict">Your pace, filler words and pauses, as estimates to think about. They never change your score.</CardText>
      <div className="rounded-card bg-ink p-6 text-white sm:px-8 sm:py-10">
        <p className="text-center font-semibold">How you spoke (example)</p>
        <dl className="mt-8 grid grid-cols-3 gap-4 text-center">
          {DELIVERY.map(({ value, label }) => (
            <div key={label} className="flex flex-col-reverse justify-end gap-2">
              <dt className="text-silver">{label}</dt>
              <dd className="font-display text-h3 font-semibold tabular-nums xl:text-h2">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </article>
  )
}

/** Drawing size of the chart, close to its size on screen: a non-scaling stroke would draw in with gaps. */
const WIDTH = 480
const HEIGHT = 128

/** An example of the progress page. The scale is fixed at 1 to 5, as it is there. */
function ProgressCard() {
  const still = useReducedMotion()
  const last = TREND.length - 1
  const x = (i: number) => 3 + (i / last) * 94
  const y = (score: number) => ((5 - score) / 4) * 100
  return (
    <article className="flex flex-col justify-between gap-10 rounded-card bg-ink p-6 sm:p-10">
      <CardText dark title="Progress across sessions">See how your scores change from one interview to the next, and what to work on now.</CardText>
      <figure aria-label={`Example: six behavioural interviews, from ${TREND[0]} to ${TREND[last]} out of 5`}
        className="rounded-card border border-white/20 bg-white/5 p-6 text-white">
        <div aria-hidden="true" className="relative mt-4 h-32">
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            {[1, 3, 5].map((tick) => <line key={tick} x1="0" x2={WIDTH} y1={(y(tick) / 100) * HEIGHT} y2={(y(tick) / 100) * HEIGHT} vectorEffect="non-scaling-stroke" className="stroke-white/15" />)}
            <motion.polyline initial={still ? false : { pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true, amount: 0.2 }}
              transition={FILL} points={TREND.map((score, i) => `${(x(i) / 100) * WIDTH},${(y(score) / 100) * HEIGHT}`).join(' ')} fill="none" strokeWidth="2" strokeLinejoin="round" className="stroke-vivid-amber" />
          </svg>
          {TREND.map((score, i) => (
            <span key={i} style={{ left: `${x(i)}%`, top: `${y(score)}%` }} className="absolute size-2.5 -translate-1/2 rounded-full bg-vivid-amber ring-3 ring-ink">
              {(i === 0 || i === last) && (
                <span className="absolute bottom-4 left-1/2 -translate-x-1/2 font-semibold tabular-nums">{score.toFixed(1)}</span>
              )}
            </span>
          ))}
        </div>
        <figcaption className="mt-6 flex flex-wrap justify-between gap-x-6 gap-y-1 text-silver">
          <span>Six interviews (example)</span>
          <span>Focus: <span className="text-white">Reflection and learning</span></span>
        </figcaption>
      </figure>
    </article>
  )
}
