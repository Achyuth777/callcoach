import { AnimatePresence, motion, useInView, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Waveform } from '../../components/Waveform'
import { TRACKS } from './content'
import dune from './dune.webp'
import grass from './grass.webp'
import { useResting } from './MotionPause'
import { CardText, GlowIcon, Monogram } from './parts'
import reach from './reach.webp'
import { Reveal, RevealGroup } from './Reveal'
import { RollingNumber } from './RollingNumber'
import { StartLink } from './StartLink'
import { BUTTON_LIGHT } from './styles'
import { Ticker } from './Ticker'
import { BEAT, FILL, FOLLOW, SLIDE } from './timing'

const CARD = 'relative isolate flex min-w-0 flex-col justify-between gap-10 overflow-hidden rounded-card p-6 sm:p-10'

/** A photo behind a dark card, under a shade that keeps the text readable. */
function Backdrop({ src, shade }: { src: string; shade: string }) {
  return (
    <span aria-hidden="true" className="absolute inset-0 -z-10">
      <img src={src} alt="" loading="lazy" className="size-full object-cover" />
      <span className={`absolute inset-0 ${shade}`} />
    </span>
  )
}

const FOLLOW_UPS = [
  { ask: 'How did you measure it?', icon: 'sliders', glow: 'blue' },
  { ask: 'What broke first?', icon: 'chat', glow: 'orange' },
  { ask: 'Why not the simpler way?', icon: 'mic', glow: 'purple' },
  { ask: 'What was your part?', icon: 'quote', glow: 'green' },
] as const

export function FollowUpCard() {
  return (
    <Reveal as="article" className={`${CARD} bg-mist`}>
      <CardText title="Follow-ups from your own words">A vague answer gets a sharper question, just as it would in the room.</CardText>
      <div className="rounded-card bg-white p-5 text-body shadow-float sm:p-7">
        <p className="text-sm text-charcoal">You</p>
        <p className="mt-1 text-lead">
          We added a cache, and the page got{' '}
          <span className="font-semibold whitespace-nowrap underline decoration-vivid-orange decoration-[3px] underline-offset-[5px]">a lot faster</span>.
        </p>
        <motion.div initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.5 }} transition={{ ...SLIDE, duration: 0.7, delay: 0.5 }}
          className="mt-7 rounded-[0.9375rem] bg-ink p-5 text-white">
          <div className="flex items-center justify-between gap-4 text-sm text-silver">
            Priya <Waveform bars={14} className="h-6 text-vivid-amber" />
          </div>
          <p className="mt-2 text-lead">How much faster? And how did you measure it?</p>
        </motion.div>
      </div>
      <div className="-mx-6 sm:-mx-10">
        <Ticker>
          {FOLLOW_UPS.map(({ ask, icon, glow }) => (
            <p key={ask} className="flex items-center gap-3 rounded-full bg-white py-2.5 pr-6 pl-3 whitespace-nowrap shadow-float">
              <span className="-m-2.5 scale-[0.6]"><GlowIcon icon={icon} glow={glow} /></span>{ask}
            </p>
          ))}
        </Ticker>
      </div>
    </Reveal>
  )
}

const AGENDA = [
  { time: '00:00', what: 'Introductions', detail: 'The format' },
  { time: '01:00', what: 'Your story', detail: 'First topic' },
  { time: '03:00', what: 'Follow-ups', detail: 'Until it’s clear' },
  { time: '05:30', what: 'Another story', detail: 'Next topic' },
  { time: '09:00', what: 'Wrap-up', detail: 'Ends on time' },
]
const ROW = 78
const ROWS_SHOWN = 4

export function PaceCard() {
  return (
    <Reveal as="article" index={1} className={`${CARD} bg-ink`}>
      <Backdrop src={grass} shade="bg-ink/45" />
      <CardText dark title="Paced like the real thing">The interviewer covers the planned topics and wraps up when your time is nearly over.</CardText>
      <div className="overflow-hidden rounded-card border border-white/20 bg-ink/60 text-white">
        <div className="flex items-center justify-between gap-4 border-b border-white/20 px-5 py-4">
          <p className="font-semibold">Behavioural, 10 min</p>
          <p className="text-sm text-mist">Example</p>
        </div>
        <ol className="sr-only">{AGENDA.map(({ time, what, detail }) => <li key={time}>{time} {what}: {detail}</li>)}</ol>
        <Agenda />
      </div>
    </Reveal>
  )
}

/** The plan of an interview. Every beat one more topic is done and the list moves up; after the last it starts over. */
function Agenda() {
  const box = useRef<HTMLDivElement>(null)
  const inView = useInView(box, { amount: 0.4 })
  const running = !useResting() && inView
  const [step, setStep] = useState(1)
  useEffect(() => {
    if (!running) return
    const beat = setInterval(() => setStep((n) => n + 1), BEAT * 1000)
    return () => clearInterval(beat)
  }, [running])
  return (
    <div ref={box} aria-hidden="true" className="relative overflow-hidden" style={{ height: ROW * ROWS_SHOWN + 6 }}>
      <AnimatePresence initial={false}>
        {Array.from({ length: ROWS_SHOWN + 1 }, (_, i) => step - 1 + i).map((n, i) => {
          const { time, what, detail } = AGENDA[n % AGENDA.length]
          const done = n <= step
          return (
            <motion.div key={n} initial={{ y: ROW * (ROWS_SHOWN + 1) + 16 }} animate={{ y: i * ROW + 16 }} exit={{ y: -ROW }} transition={{ ...SLIDE, duration: 0.7 }}
              className="absolute inset-x-5 top-0 grid grid-cols-[3rem_1fr] items-center gap-4">
              <span className="text-sm text-mist tabular-nums">{time}</span>
              <span className="relative isolate flex h-13 items-center overflow-hidden rounded-chip border border-white/20 bg-ink/80 px-4">
                <motion.span initial={false} animate={{ opacity: done ? 1 : 0 }} transition={{ duration: 0.4, delay: 0.25 }} className="absolute inset-0 -z-10 bg-[#0e6a08]" />
                <motion.svg initial={false} animate={{ scale: done ? 1 : 0 }} transition={{ ...SLIDE, delay: 0.25 }} viewBox="0 0 16 16" className="size-4 shrink-0">
                  <circle cx="8" cy="8" r="8" fill="#fff" />
                  <path d="M4.5 8.2 7 10.6l4.4-5" fill="none" stroke="#0e6a08" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </motion.svg>
                <motion.span initial={false} animate={{ x: done ? 8 : -16 }} transition={{ ...SLIDE, delay: 0.25 }} className="whitespace-nowrap">{what}</motion.span>
                <span className="ml-auto text-sm whitespace-nowrap text-mist max-sm:hidden md:max-lg:hidden">{detail}</span>
              </span>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}

/** The look of each interview type, in the order of TRACKS. */
const TYPES = [
  { card: 'border-[#7ed957] bg-[#d5efcb]', badge: 'bg-[#0e6a08]' },
  { card: 'border-transparent bg-[#eadcf8]', badge: 'bg-[#7a00d8]' },
  { card: 'border-transparent bg-[#f9d5c6]', badge: 'bg-[#b93700]' },
  { card: 'border-transparent bg-[#d9dcf7]', badge: 'bg-vivid-blue' },
]

export function PersonaCard() {
  const card = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: card, offset: ['start end', 'end start'] })
  const progress = useSpring(scrollYProgress, FOLLOW)
  return (
    <Reveal as="article" className="on-dark relative isolate overflow-hidden rounded-card bg-[#040608] md:col-span-2">
      <img src={reach} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 -z-10 size-full object-cover object-left max-lg:opacity-50" />
      <div ref={card} className="grid gap-12 px-6 pt-6 sm:px-10 sm:pt-10 lg:min-h-130 lg:grid-cols-2">
        <div className="flex flex-col items-start justify-between gap-8 lg:pb-10">
          <div>
            <CardText dark title="Choose who sits across the table">Warm up with Alex. Go to Priya when you want to be tested.</CardText>
            <div className="mt-7"><StartLink className={BUTTON_LIGHT}>Pick your interviewer</StartLink></div>
          </div>
          <p className="text-sm text-mist">Examples. The real questions depend on your role and your answers.</p>
        </div>
        <div className="relative mx-auto w-full max-w-md self-end lg:mr-0">
          <Persona name="Priya" style="Demanding and probing" line="That’s the what. I asked about the why." progress={progress} travel={90} className="xl:top-10 xl:-left-50" />
          <Persona name="Alex" style="Friendly and encouraging" line="Take a moment. What made you choose that?" progress={progress} travel={-70} className="xl:bottom-6 xl:-left-48" />
          <div className="rounded-t-[2.25rem] border-[9px] border-b-0 border-[#26282a] bg-paper px-4 pt-6 pb-8 text-ink sm:px-6">
            <div className="flex items-center justify-between gap-3">
              <p className="font-display text-xl leading-tight font-semibold">Your next interview</p>
              <p className="rounded-full bg-vivid-amber px-3.5 py-1.5 text-sm whitespace-nowrap">{TRACKS.length} types</p>
            </div>
            <RevealGroup as="ul" className="mt-6 grid grid-cols-2 gap-3 sm:gap-4">
              {TRACKS.map(({ name, interviewer, rubric }, i) => (
                <Reveal as="li" key={name} className={`flex min-h-36 flex-col justify-between gap-4 rounded-card border p-3.5 sm:p-4 ${TYPES[i].card}`}>
                  <span className={`w-fit rounded-full px-2.5 py-1 text-xs text-white ${TYPES[i].badge}`}>{rubric.length} criteria</span>
                  <span><span className="block font-semibold">{name}</span><span className="text-sm text-charcoal">with {interviewer}</span></span>
                </Reveal>
              ))}
            </RevealGroup>
          </div>
        </div>
      </div>
    </Reveal>
  )
}

interface PersonaProps {
  name: 'Alex' | 'Priya'
  style: string
  line: string
  progress: MotionValue<number>
  /** Pixels it floats as the page scrolls. */
  travel: number
  className: string
}

/** An interviewer's card: beside the list on large screens, above it on small ones. */
function Persona({ name, style, line, progress, travel, className }: PersonaProps) {
  const still = useReducedMotion()
  const y = useTransform(progress, [0, 1], [travel / 2, -travel / 2])
  return (
    <motion.div style={still ? undefined : { y }} className={`z-10 rounded-card bg-white p-4 text-ink shadow-[0_16px_40px_rgb(0_0_0/0.35)] max-xl:mb-4 max-xl:transform-none! xl:absolute xl:w-56 ${className}`}>
      <div className="flex items-center gap-3">
        <span className="-m-1 scale-[0.8]"><Monogram name={name} /></span>
        <div>
          <h4 className="font-semibold">{name}</h4>
          <p className="text-xs text-charcoal">{style}</p>
        </div>
      </div>
      <p className="mt-3 text-sm font-semibold text-balance">“{line}”</p>
    </motion.div>
  )
}

const RINGS = [
  { label: 'Structure', score: 4, color: 'var(--color-vivid-amber)', size: 'size-18 sm:size-22' },
  { label: 'Ownership', score: 5, color: '#a855ff', size: 'size-24 sm:size-32' },
  { label: 'Reflection', score: 3, color: 'var(--color-vivid-orange)', size: 'size-18 sm:size-22' },
]

export function ReportCard() {
  return (
    <Reveal as="article" className={`${CARD} bg-ink`}>
      <Backdrop src={dune} shade="bg-[linear-gradient(#131515_0%,rgb(19_21_21/0.75)_35%,rgb(19_21_21/0.35)_100%)]" />
      <CardText dark title="A report you can act on">See what worked and what to practise next, with your own words as the proof.</CardText>
      <figure className="rounded-card bg-ink px-4 py-8 text-white sm:px-6">
        <figcaption className="text-center font-semibold">Your scores at a glance (example)</figcaption>
        <ul className="mt-6 flex items-end justify-center gap-4 sm:gap-10 md:max-lg:gap-4">
          {RINGS.map((ring, i) => <Ring key={ring.label} {...ring} delay={0.3 + i * 0.12} />)}
        </ul>
      </figure>
      <dl className="grid grid-cols-2 gap-4 text-white lg:gap-7.5">
        <Fact value="05" term="Criteria scored" detail="Each with a comment" />
        <Fact value="09" term="Quotes checked" detail="Against the transcript" />
      </dl>
    </Reveal>
  )
}

function Ring({ label, score, color, size, delay }: { label: string; score: number; color: string; size: string; delay: number }) {
  const still = useReducedMotion()
  return (
    <li className="flex flex-col items-center gap-3">
      <span className={`relative grid place-items-center ${size}`}>
        <svg aria-hidden="true" viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" fill="none" strokeWidth="8" strokeLinecap="round">
          <circle cx="50" cy="50" r="45" stroke="#fff" strokeOpacity="0.1" />
          <motion.circle cx="50" cy="50" r="45" stroke={color} initial={{ pathLength: still ? score / 5 : 0 }} whileInView={{ pathLength: score / 5 }}
            viewport={{ once: true, amount: 0.6 }} transition={{ ...FILL, delay }} />
        </svg>
        <span className="font-semibold whitespace-nowrap">{score} / 5</span>
      </span>
      <span className="text-silver max-sm:text-sm">{label}</span>
    </li>
  )
}

function Fact({ value, term, detail }: { value: string; term: string; detail: string }) {
  return (
    <div className="flex min-h-36 flex-col justify-between gap-4 rounded-card border border-white/20 bg-ink/60 p-4 lg:p-5">
      <dt className="flex items-start justify-between gap-2">
        <span className="font-semibold">{term}</span>
        <span className="font-display text-h3 leading-none font-semibold"><RollingNumber value={value} delay={0.4} /></span>
      </dt>
      <dd className="text-sm text-mist lg:text-base">{detail}</dd>
    </div>
  )
}

const GLOWS = ['green', 'purple', 'orange', 'blue'] as const
const ICONS = ['chat', 'sliders', 'quote', 'mic'] as const

export function PauseCard() {
  return (
    <Reveal as="article" index={1} className={`${CARD} bg-ink`}>
      <CardText dark title="Room to think">You choose how long a silence may last before it ends your answer: up to four seconds.</CardText>
      <div className="relative -mx-6 grid min-h-100 flex-1 place-items-center py-6 sm:-mx-10">
        <div aria-hidden="true" className="absolute inset-0 grid content-center gap-5 overflow-hidden opacity-60 [mask-image:radial-gradient(70%_60%_at_50%_50%,#000_30%,transparent)]">
          {[0, 1, 2, 3, 0].map((track, row) => (
            <Ticker key={row} direction={row % 2 ? 'right' : 'left'}>
              {TRACKS[track].rubric.map((criterion, i) => (
                <div key={criterion} className="flex w-60 items-center gap-3 rounded-chip border border-white/20 p-3 text-white">
                  <span className="-m-1.5 scale-75"><GlowIcon icon={ICONS[(i + row) % 4]} glow={GLOWS[(i + row) % 4]} /></span>
                  <span className="leading-tight">{criterion}<span className="block text-sm">{TRACKS[track].name}</span></span>
                </div>
              ))}
            </Ticker>
          ))}
        </div>
        <div role="img" aria-label="Example from the interview room: CallCoach keeps listening while you think. The choices are I’m done and Repeat question."
          className="relative w-[calc(100%-4.5rem)] max-w-88 rounded-card border border-white/20 bg-[linear-gradient(120deg,#262a33_0%,#34292a_55%,#26302a_100%)] p-6 pt-10 text-white shadow-[0_24px_60px_rgb(0_0_0/0.5)] sm:p-9">
          <Swing>
            <svg viewBox="0 0 24 24" className="size-8 text-ink" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z" />
            </svg>
          </Swing>
          <p className="text-sm text-silver">Listening</p>
          <p className="mt-2 font-display text-xl font-semibold">Still thinking? Take a breath</p>
          <p className="mt-2 text-silver">A short silence won’t end your answer.</p>
          <div className="mt-7 grid gap-2.5 text-center text-sm lg:grid-cols-2">
            <span className="rounded-chip bg-white py-3 text-ink">I’m done</span>
            <span className="rounded-chip bg-ink py-3">Repeat question</span>
          </div>
        </div>
      </div>
    </Reveal>
  )
}

/** The badge on the corner of the card, swinging slowly like a bell. */
function Swing({ children }: { children: ReactNode }) {
  const badge = useRef<HTMLSpanElement>(null)
  const inView = useInView(badge)
  const resting = useResting() || !inView
  return (
    <motion.span ref={badge} animate={{ rotate: resting ? 0 : [0, 17, -8, 0] }} transition={resting ? SLIDE : { duration: 7, repeat: Infinity, ease: 'easeInOut' }}
      className="absolute -top-8 -left-3 grid size-16 place-items-center rounded-full bg-vivid-amber shadow-[0_8px_24px_rgb(255_152_3/0.5)] sm:-left-6">
      {children}
    </motion.span>
  )
}
