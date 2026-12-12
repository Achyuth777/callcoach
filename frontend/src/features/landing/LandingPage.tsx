import { useRef } from 'react'
import { Link } from 'react-router'
import { PageHeading } from '../../components/PageHeading'
import { PhoneNotice } from '../../components/PhoneNotice'
import { PublicFooter, PublicHeader } from '../../components/PublicFrame'
import { SkipLink } from '../../components/SkipLink'
import { Faq } from './Faq'
import { Features } from './Features'
import { HowItWorks } from './HowItWorks'
import { RoomPreview } from './RoomPreview'
import { Scoring } from './Scoring'
import { BUTTON, BUTTON_LIGHT, H2, SECTION, START, WIDTH } from './styles'
import { Tracks } from './TrackTabs'

/** The public start page (`/`) for visitors. Layout and tokens follow the Habitline design file. */
export function LandingPage() {
  const main = useRef<HTMLElement>(null)
  return (
    <div className="studio">
      <SkipLink target={main} />
      <PhoneNotice />
      <PublicHeader sections />
      <main ref={main} tabIndex={-1} className="outline-none">
        <Hero />
        <Statement />
        <Features />
        <Tracks />
        <HowItWorks />
        <Scoring />
        <Trust />
        <Faq />
        <Closing />
      </main>
      <PublicFooter sections />
    </div>
  )
}

function Hero() {
  return (
    <div className="on-dark relative isolate overflow-x-clip">
      <div aria-hidden="true" className="hero-light hero-curve absolute inset-x-0 top-0 -z-10 h-[62rem]" />
      <div className={`${WIDTH} pt-32 pb-16 text-center text-white`}>
        <p className="mx-auto w-fit rounded-full border border-white/20 bg-white/10 px-5 py-2 text-xs sm:text-sm">Desktop Chrome or Edge · Free · No audio stored</p>
        <PageHeading title="The closest thing to a real interview, without the stakes." tabTitle="Practise job interviews out loud"
          className="mx-auto mt-5 max-w-[56rem] font-display text-[2.5rem] leading-[1.1] font-medium! text-balance text-white! sm:text-h1 sm:leading-[1.1] xl:text-[5rem]" />
        <p className="mx-auto mt-6 max-w-xl text-lead text-balance">
          Talk to an AI interviewer that listens, follows up, and shows you which of your words earned the score.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-4 sm:gap-5">
          <Link to={START} className={BUTTON_LIGHT}>Start Mock Interview</Link>
          <a href="#how-it-works" className="inline-flex items-center rounded-full border border-white/40 bg-white/5 px-8.5 py-4 text-body transition-colors hover:bg-white/15">See how it works</a>
        </div>
        <div className="mt-12"><RoomPreview /></div>
      </div>
    </div>
  )
}

/** Who it is for (PRD §3). */
const PEOPLE = ['Graduates', 'Engineers changing jobs', 'Career switchers', 'Non-native speakers']

function Statement() {
  return (
    <section aria-label="Who CallCoach is for" className={`${WIDTH} py-16 text-center lg:py-24`}>
      <p className="mx-auto max-w-[62rem] font-display text-[1.75rem] leading-tight font-semibold text-balance sm:text-h2">
        Reading answers is easy. Saying them to someone who asks “why?” is the part worth practising.
      </p>
      <p className="mt-10 text-lead text-charcoal">Made for people with an interview coming up.</p>
      <ul className="mt-4 flex flex-wrap justify-center gap-3.5">
        {PEOPLE.map((who) => <li key={who} className="rounded-full bg-mist px-4 py-2 text-sm">{who}</li>)}
      </ul>
    </section>
  )
}

const PROMISES = [
  { value: '$0', title: 'No cost', text: 'No card and no paid plan. Daily limits keep it free.' },
  { value: '0', title: 'Recordings stored', text: 'We never receive your audio. Your browser turns speech into text.' },
  { value: 'Off', title: 'Your webcam', text: 'We never ask for it, and we don’t guess your emotions or confidence.' },
  { value: 'AA', title: 'Accessibility', text: 'Built for WCAG 2.2 AA: captions, keyboard, reduced motion, typed answers.' },
]

function Trust() {
  return (
    <section aria-labelledby="trust-title" className={`${WIDTH} py-16 lg:py-24`}>
      <h2 id="trust-title" className={`${H2} mx-auto max-w-2xl text-center`}>Private by design, free by design</h2>
      <dl className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
        {PROMISES.map(({ value, title, text }) => (
          <div key={title} className="border-t border-ink/15 pt-6">
            <dt>
              <span className="block font-display text-h1 leading-none font-semibold">{value}</span>
              <span className="mt-5 block text-body font-semibold">{title}</span>
            </dt>
            <dd className="mt-1 text-body text-charcoal">{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function Closing() {
  return (
    <section aria-labelledby="closing-title" className={`${SECTION} text-center`}>
      <h2 id="closing-title" className="mx-auto max-w-3xl font-display text-[2.5rem] leading-tight font-semibold text-balance sm:text-h1">Give your worst answer here first</h2>
      <p className="mx-auto mt-5 max-w-md text-lead text-charcoal">Then try it again, with your own words in front of you.</p>
      <Link to={START} className={`${BUTTON} mt-9`}>Start Mock Interview</Link>
    </section>
  )
}
