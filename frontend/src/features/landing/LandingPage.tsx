import { motion, MotionConfig } from 'motion/react'
import { useRef } from 'react'
import { PageHeading } from '../../components/PageHeading'
import { PhoneNotice } from '../../components/PhoneNotice'
import { PublicFooter, PublicHeader } from '../../components/PublicFrame'
import { SkipLink } from '../../components/SkipLink'
import { LANDING_ONLY } from '../../landingOnly'
import { Anywhere } from './Anywhere'
import clouds from './clouds.webp'
import { Faq } from './Faq'
import { Features } from './Features'
import { HowItWorks } from './HowItWorks'
import { PhoneReport } from './PhoneReport'
import { photo } from './photos'
import { Reveal } from './Reveal'
import { RoomPreview } from './RoomPreview'
import { Scoring } from './Scoring'
import { StartLink } from './StartLink'
import { Statement } from './Statement'
import { BUTTON, BUTTON_LIGHT, H2, SECTION, WIDTH } from './styles'
import { EASE, STAGGER } from './timing'
import { Tracks } from './TrackTabs'

/** The public start page (`/`) for visitors. Layout and tokens follow the Habitline design file. */
export function LandingPage() {
  const main = useRef<HTMLElement>(null)
  return (
    <MotionConfig reducedMotion="user">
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
          <PhoneReport />
          <Anywhere />
          <Trust />
          <Faq />
          <Closing />
        </main>
        <PublicFooter sections />
      </div>
    </MotionConfig>
  )
}

/** The hero's parts come in one after the other. */
const HERO = { shown: { transition: { staggerChildren: STAGGER } } }
const HERO_PART = { hidden: { opacity: 0, y: 18 }, shown: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } }

function Hero() {
  const background = photo('hero-bg')
  return (
    <motion.div variants={HERO} initial="hidden" animate="shown" className="on-dark relative isolate overflow-x-clip pb-16 text-center text-white">
      <div className="relative">
        {/* Measured from the text above the window, so it always reaches behind the window's top, however the text wraps. */}
        <div aria-hidden="true" className="hero-curve absolute inset-x-0 top-0 -bottom-104 -z-10 xl:-bottom-92">
          {background && <img src={background} alt="" className="absolute inset-0 size-full object-cover object-right-top brightness-75" />}
          <div className={`hero-light absolute inset-0 ${background ? 'opacity-55' : ''}`} />
        </div>
        <div className={`${WIDTH} pt-32`}>
          <motion.p variants={HERO_PART} className="mx-auto w-fit rounded-full border border-white/20 bg-white/10 px-5 py-2 text-xs sm:text-sm">
            {LANDING_ONLY ? 'Preview: interviews aren’t online yet' : 'Desktop Chrome or Edge · Free · No audio stored'}
          </motion.p>
          <motion.div variants={HERO_PART}>
            <PageHeading title="The closest thing to a real interview, without the stakes." tabTitle="Practise job interviews out loud"
              className="mx-auto mt-5 max-w-[56rem] font-display text-[2.5rem] leading-[1.1] font-medium! text-balance text-white! sm:text-h1 sm:leading-[1.1] xl:text-[5rem]" />
          </motion.div>
          <motion.p variants={HERO_PART} className="mx-auto mt-6 max-w-xl text-lead text-balance">
            Talk to an AI interviewer that listens, follows up, and shows you which of your words earned the score.
          </motion.p>
          <motion.div variants={HERO_PART} className="mt-8 flex flex-wrap justify-center gap-4 sm:gap-5">
            <StartLink className={BUTTON_LIGHT} />
            <a href="#how-it-works" className="inline-flex items-center rounded-full border border-white/40 bg-white/5 px-8.5 py-4 text-body transition-colors hover:bg-white/15">See how it works</a>
          </motion.div>
        </div>
      </div>
      <motion.div variants={HERO_PART} className={`${WIDTH} mt-12`}><RoomPreview /></motion.div>
    </motion.div>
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
        {PROMISES.map(({ value, title, text }, i) => (
          <Reveal key={title} index={i} className="border-t border-ink/15 pt-6">
            <dt>
              <span className="block font-display text-h1 leading-none font-semibold">{value}</span>
              <span className="mt-5 block text-body font-semibold">{title}</span>
            </dt>
            <dd className="mt-1 text-body text-charcoal">{text}</dd>
          </Reveal>
        ))}
      </dl>
    </section>
  )
}

function Closing() {
  return (
    <section aria-labelledby="closing-title" className="relative isolate overflow-x-clip">
      <img src={clouds} alt="" aria-hidden="true" loading="lazy" className="soft-edges absolute bottom-0 left-1/2 -z-10 w-[max(100%,80rem)] max-w-none -translate-x-1/2" />
      <div className={`${SECTION} text-center lg:pb-40`}>
      <h2 id="closing-title" className="mx-auto max-w-3xl font-display text-[2.5rem] leading-tight font-semibold text-balance sm:text-h1">Give your worst answer here first</h2>
      <p className="mx-auto mt-5 max-w-md text-lead text-charcoal">Then try it again, with your own words in front of you.</p>
      <StartLink className={`${BUTTON} mt-9`} />
      </div>
    </section>
  )
}
