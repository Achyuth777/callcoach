import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { useRef } from 'react'
import { LANDING_ONLY } from '../../landingOnly'
import card1 from './card-1.webp'
import card2 from './card-2.webp'
import card3 from './card-3.webp'
import { TRACKS } from './content'
import { GlowIcon, Label } from './parts'
import { Reveal } from './Reveal'
import { H2, SECTION } from './styles'

type Card = { photo: string } | { topic: string; icon: 'sliders' | 'mic' | 'quote' | 'chat'; glow: 'blue' | 'purple' | 'green' | 'orange' }

/** Things people practise talking about, between photos. Decoration: the sections above say it in words. */
const ROWS: Card[][] = [
  [
    { topic: 'A project that failed', icon: 'chat', glow: 'orange' }, { photo: card1 }, { topic: 'Trade-offs', icon: 'sliders', glow: 'blue' },
    { photo: card3 }, { topic: 'Why this role?', icon: 'mic', glow: 'purple' }, { photo: card2 }, { topic: 'Slow queries', icon: 'quote', glow: 'green' },
    { photo: card1 }, { topic: 'Handling conflict', icon: 'chat', glow: 'orange' },
  ],
  [
    { photo: card3 }, { topic: 'Data modelling', icon: 'sliders', glow: 'green' }, { photo: card2 }, { topic: 'Your career so far', icon: 'mic', glow: 'purple' },
    { photo: card1 }, { topic: 'Scaling a service', icon: 'sliders', glow: 'blue' }, { photo: card3 }, { topic: 'Disagreeing well', icon: 'chat', glow: 'orange' },
    { photo: card1 },
  ],
]

export function PhoneReport() {
  const stage = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: stage, offset: ['start end', 'end start'] })
  return (
    <section aria-labelledby="phone-title" className="overflow-x-clip">
      <div className={`${SECTION} flex flex-col items-center text-center`}>
        <Label>After the interview</Label>
        <h2 id="phone-title" className={`${H2} mt-4 max-w-3xl`}>Practise at your desk, read your report anywhere</h2>
        <p className="mt-5 max-w-xl text-body text-charcoal">
          Interviews need a computer. {LANDING_ONLY ? 'Once CallCoach is online, the report will open' : 'The report opens'} in your phone’s browser too, so you can go over it on the way to the real one.
        </p>
        <div ref={stage} className="relative mt-14 flex w-full justify-center">
          <div aria-hidden="true" className="card-rows absolute inset-y-0 left-1/2 flex w-screen max-w-[90rem] -translate-x-1/2 flex-col justify-center gap-5">
            <Row cards={ROWS[0]} progress={scrollYProgress} travel={120} />
            <Row cards={ROWS[1]} progress={scrollYProgress} travel={-120} />
          </div>
          <Reveal className="relative"><Phone /></Reveal>
        </div>
      </div>
    </section>
  )
}

/** A row of cards that slides `travel` pixels sideways as the page scrolls. It rests when the page does. */
function Row({ cards, progress, travel }: { cards: Card[]; progress: MotionValue<number>; travel: number }) {
  const still = useReducedMotion()
  const x = useTransform(progress, [0, 1], [-travel, travel])
  return (
    <motion.div style={still ? undefined : { x }} className="flex justify-center gap-5">
      {cards.map((card, i) => 'photo' in card
        ? <img key={i} src={card.photo} alt="" loading="lazy" width={150} height={150} className="size-37.5 shrink-0 rounded-card object-cover" />
        : (
          <div key={i} className="flex size-37.5 shrink-0 flex-col items-center justify-center gap-4 rounded-card bg-white px-3 shadow-float">
            <GlowIcon icon={card.icon} glow={card.glow} />
            <p className="leading-tight text-balance">{card.topic}</p>
          </div>
        ))}
    </motion.div>
  )
}

const SCORES = [4, 5, 4, 4, 4]

function Phone() {
  return (
    <div role="img" aria-label="Example of a report on a phone: behavioural interview, 4.2 out of 5 overall, with a score for each criterion and a quote from an answer."
      className="w-76 overflow-hidden rounded-[3rem] border-[9px] border-ink bg-paper text-left shadow-[0_0_0_2px_#5b5550,0_30px_80px_rgb(19_21_21/0.45)] sm:w-85">
      <div className="rounded-b-[1.75rem] bg-ink px-6 pt-3 pb-6 text-white">
        <div className="flex items-center justify-between text-sm">
          <span className="w-14 tabular-nums">19:02</span>
          <span className="h-6.5 w-22 rounded-full bg-black" />
          <svg viewBox="0 0 56 14" className="w-14" fill="currentColor">
            <path d="M12 9h3v4h-3zM17 6h3v7h-3zM22 4h3v9h-3zM27 1h3v12h-3z" /><rect x="36" y="2" width="18" height="10" rx="3" />
          </svg>
        </div>
        <p className="mt-6 font-display text-xl font-semibold">Your report</p>
        <p className="text-sm text-silver">Behavioural, with Priya</p>
        <div className="mt-4 flex items-end justify-between rounded-card border border-white/15 bg-white/5 p-4">
          <p className="font-display text-h2 leading-none font-semibold whitespace-nowrap sm:text-h1">4.2<span className="font-body text-base text-silver"> / 5</span></p>
          <svg viewBox="0 0 110 50" className="w-22 sm:w-27" fill="none" stroke="var(--color-vivid-orange)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 43 24 34 45 38 66 24 87 19 107 7" />
          </svg>
        </div>
      </div>
      <div className="p-5">
        <div className="grid grid-cols-2 gap-3">
          <Tile value="132" label="words a minute" />
          <Tile value="3" label="long pauses" />
        </div>
        <p className="mt-5 font-semibold">Scores</p>
        <div className="mt-2 rounded-card bg-white px-4 py-1.5 shadow-float">
          {TRACKS[2].rubric.map((criterion, i) => (
            <div key={criterion} className="flex items-center justify-between gap-3 py-2 text-sm">
              {criterion}
              <span className="flex shrink-0 gap-0.5">
                {[1, 2, 3, 4, 5].map((n) => <span key={n} className={`h-1.5 w-3 rounded-full ${n <= SCORES[i] ? 'bg-vivid-orange' : 'bg-mist'}`} />)}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-3 rounded-t-card bg-mist px-4 pt-3.5 pb-5 text-sm">
          <p className="text-charcoal">You said</p>
          <p className="mt-1 font-medium">“I gave every invoice a key made from the customer and the billing period.”</p>
        </div>
      </div>
    </div>
  )
}

function Tile({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-chip bg-white p-3 shadow-float">
      <span className="font-display text-xl font-semibold">{value}</span>
      <span className="text-xs leading-tight text-charcoal">{label}</span>
    </div>
  )
}
