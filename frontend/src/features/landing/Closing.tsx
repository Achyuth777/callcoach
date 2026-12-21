import { motion, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react'
import { useRef } from 'react'
import { LANDING_ONLY } from '../../landingOnly'
import { GuestButton } from '../auth/GuestButton'
import cloud1 from './cloud-1.webp'
import cloud2 from './cloud-2.webp'
import cloud3 from './cloud-3.webp'
import hand from './hand.webp'
import qr from './qr.svg'
import { ReportScreen } from './ReportScreen'
import { Reveal, RevealGroup } from './Reveal'
import { StartLink } from './StartLink'
import { BUTTON, WIDTH } from './styles'
import { FOLLOW } from './timing'

/** The clouds, and how many pixels right and down of its place each one starts. */
const BEHIND = [
  { src: cloud3, from: [-400, 40], className: 'top-[24%] -left-40 w-[46rem]' },
  { src: cloud2, from: [600, -80], className: 'top-[20%] -right-60 w-[54rem]' },
  { src: cloud1, from: [400, 100], className: 'right-0 -bottom-10 w-[50rem]' },
]
const IN_FRONT = [
  { src: cloud2, from: [-420, 60], className: '-bottom-16 left-[8%] w-[46rem]' },
  { src: cloud1, from: [420, 60], className: '-right-20 -bottom-28 w-[48rem]' },
]

/** The end of the page. On large screens it stays in place for a moment while the clouds close in around the phone. */
export function Closing() {
  const section = useRef<HTMLElement>(null)
  const still = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: section, offset: ['start end', 'end end'] })
  const progress = useSpring(scrollYProgress, FOLLOW)
  const y = useTransform(progress, [0.2, 0.7], [250, 0])
  return (
    <section ref={section} aria-labelledby="closing-title" className={still ? '' : 'lg:h-[150vh]'}>
      <div className="relative isolate overflow-clip pt-16 lg:sticky lg:top-0 lg:h-screen lg:min-h-160 lg:pt-28">
        {BEHIND.map((cloud, i) => <Cloud key={i} {...cloud} progress={progress} layer="-z-10" />)}
        <div className={`${WIDTH} grid items-start gap-12 lg:h-full lg:grid-cols-[1fr_auto_1fr] lg:gap-6`}>
          <RevealGroup className="text-center lg:pt-24 lg:text-left">
            <Reveal>
              <h2 id="closing-title" className="mx-auto max-w-xl font-display text-[2.5rem] leading-tight font-semibold text-balance lg:text-h3">Give your worst answer here first</h2>
            </Reveal>
            <Reveal className="mt-4"><p className="mx-auto max-w-md text-body text-charcoal">Then try it again, with your own words in front of you.</p></Reveal>
            <Reveal className="mt-8">
              <div className="flex flex-wrap items-start justify-center gap-4 lg:justify-start">
                <StartLink className={BUTTON} />
                <GuestButton label="Try a Demo Interview" className="rounded-full border border-ink/30 bg-white px-8.5 py-4 text-body disabled:opacity-60" />
              </div>
            </Reveal>
          </RevealGroup>
          <motion.div style={still ? undefined : { y }} role="img" aria-label="A hand holding a phone with an example report: 4.2 out of 5 overall, and a score for each criterion."
            className="relative w-[27rem] shrink-0 justify-self-center max-sm:[zoom:0.72] lg:w-[max(25rem,min((100vh-8rem)*0.654,36vw,34rem))] lg:self-end">
            {/* The photo has a hole where its screen is. */}
            <div className="absolute top-[0.9%] left-[14.8%] h-[84.2%] w-[60.4%] overflow-hidden rounded-[13%/6%]"><ReportScreen short /></div>
            <img src={hand} alt="" loading="lazy" width={840} height={1285} className="relative w-full" />
          </motion.div>
          <RevealGroup className="max-lg:hidden lg:pt-24 lg:pl-4">
            <Reveal><h3 className="font-display text-h3 font-semibold text-balance">Scan the code to take this page with you</h3></Reveal>
            <Reveal className="mt-4">
              <p className="text-body text-charcoal">{LANDING_ONLY ? 'Interviews need a computer, and aren’t online yet.' : 'Interviews need a computer.'}</p>
            </Reveal>
            <Reveal className="mt-7 w-fit rounded-[1.75rem] bg-white p-3 shadow-float">
              <div className="rounded-card bg-mist p-5">
                <div className="rounded-chip bg-white p-4"><img src={qr} alt="QR code for call-coach-v1.vercel.app" width={148} height={148} loading="lazy" className="size-37" /></div>
              </div>
            </Reveal>
          </RevealGroup>
        </div>
        {IN_FRONT.map((cloud, i) => <Cloud key={i} {...cloud} progress={progress} layer="pointer-events-none" />)}
      </div>
    </section>
  )
}

function Cloud({ src, from, progress, layer, className }: { src: string; from: number[]; progress: MotionValue<number>; layer: string; className: string }) {
  const still = useReducedMotion()
  const x = useTransform(progress, [0.25, 0.95], [from[0], 0])
  const y = useTransform(progress, [0.25, 0.95], [from[1], 0])
  return <motion.img src={src} alt="" aria-hidden="true" loading="lazy" style={still ? undefined : { x, y }} className={`absolute max-w-none ${layer} ${className}`} />
}
