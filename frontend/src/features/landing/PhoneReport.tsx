import { motion } from 'motion/react'
import { LANDING_ONLY } from '../../landingOnly'
import card1 from './card-1.webp'
import card2 from './card-2.webp'
import card3 from './card-3.webp'
import { GlowIcon, Label } from './parts'
import { ReportScreen } from './ReportScreen'
import { Reveal, RevealGroup } from './Reveal'
import { H2, SECTION } from './styles'
import { Ticker } from './Ticker'
import { FILL } from './timing'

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

/** The phone comes up from below, a little tilted, and straightens. */
const RISE = {
  initial: { opacity: 0, y: 120, rotate: -6 }, whileInView: { opacity: 1, y: 0, rotate: 0 },
  viewport: { once: true, amount: 0.15 }, transition: { ...FILL, duration: 1.1, delay: 0.3 },
} as const

export function PhoneReport() {
  return (
    <section aria-labelledby="phone-title" className="overflow-x-clip">
      <div className={`${SECTION} flex flex-col items-center text-center`}>
        <RevealGroup className="flex flex-col items-center">
          <Reveal><Label>After the interview</Label></Reveal>
          <Reveal className="mt-4 max-w-3xl"><h2 id="phone-title" className={H2}>Practise at your desk, read your report anywhere</h2></Reveal>
          <Reveal className="mt-5 max-w-xl">
            <p className="text-body text-charcoal">
              Interviews need a computer. {LANDING_ONLY ? 'Once CallCoach is online, the report will open' : 'The report opens'} in your phone’s browser too, so you can go over it on the way to the real one.
            </p>
          </Reveal>
        </RevealGroup>
        <div className="relative mt-14 flex w-full justify-center">
          <div aria-hidden="true" className="card-rows absolute inset-y-0 left-1/2 flex w-screen max-w-[90rem] -translate-x-1/2 flex-col justify-center gap-5">
            <Ticker direction="right"><Cards cards={ROWS[0]} /></Ticker>
            <Ticker><Cards cards={ROWS[1]} /></Ticker>
          </div>
          <motion.div {...RISE} role="img" aria-label="Example of a report on a phone: behavioural interview, 4.2 out of 5 overall after six interviews, with a score for each criterion and a quote from an answer."
            className="relative w-76 overflow-hidden rounded-[3rem] border-[9px] border-ink bg-paper shadow-[0_0_0_2px_#5b5550,0_30px_80px_rgb(19_21_21/0.45)] sm:w-85">
            <ReportScreen />
          </motion.div>
        </div>
      </div>
    </section>
  )
}

function Cards({ cards }: { cards: Card[] }) {
  return cards.map((card, i) => 'photo' in card
    ? <img key={i} src={card.photo} alt="" loading="lazy" width={150} height={150} className="size-37.5 shrink-0 rounded-card object-cover" />
    : (
      <div key={i} className="flex size-37.5 shrink-0 flex-col items-center justify-center gap-4 rounded-card bg-white px-3 shadow-float">
        <GlowIcon icon={card.icon} glow={card.glow} />
        <p className="leading-tight text-balance">{card.topic}</p>
      </div>
    ))
}
