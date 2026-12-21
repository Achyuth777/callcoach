import { motion, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react'
import { useRef, type ReactNode } from 'react'
import { Waveform } from '../../components/Waveform'
import { Monogram } from './parts'
import { ENTER, FOLLOW } from './timing'

const SAID = 'The main problem was that the queue could deliver the same event twice.'
const LIVE = 'I gave every invoice a key made from the customer and the billing period, and put a unique constraint on it in the database.'

const arrive = (delay: number) => ({ initial: { opacity: 0, y: 20 }, animate: { opacity: 1, y: 0 }, transition: { ...ENTER, delay } })

/** The hero's picture of the interview room. One picture for screen readers: its buttons are not real ones. */
export function RoomPreview() {
  const room = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: room, offset: ['start end', 'end start'] })
  const progress = useSpring(scrollYProgress, FOLLOW)
  return (
    <div ref={room} role="img" className="relative text-left text-white"
      aria-label="Example of the interview room in a browser window: Priya has asked a follow-up question, CallCoach is listening, and the answer appears as live captions. 9 minutes and 8 seconds are left.">
      <motion.div {...arrive(0.7)} className="mx-auto max-w-[52rem] overflow-hidden rounded-[1.75rem] border-[6px] border-white/10 bg-ink bg-clip-padding shadow-[0_30px_80px_rgb(19_21_21/0.45)]">
        <div className="flex items-center gap-4 border-b border-white/10 px-5 py-3.5">
          <span className="flex gap-2">{[0, 1, 2].map((n) => <span key={n} className="size-3 rounded-full bg-white/20" />)}</span>
          <span className="mx-auto rounded-full bg-white/10 px-5 py-1.5 text-sm text-silver">Interview room</span>
          <span className="text-sm text-silver">Example</span>
        </div>
        <div className="p-5 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-display text-xl font-medium sm:text-h6">Behavioural interview</p>
              <p className="mt-1 text-silver">with Priya · Backend engineer · 10 min</p>
            </div>
            <p className="rounded-full bg-white/10 px-4 py-2 text-sm whitespace-nowrap tabular-nums">9:08 left</p>
          </div>
          <div className="mt-6 flex items-center gap-5 rounded-card border border-white/20 bg-white/5 p-5">
            <Monogram name="Priya" active />
            <Waveform speaking bars={60} className="h-12 min-w-0 flex-1 justify-between overflow-hidden text-vivid-amber max-sm:[&>*:nth-child(n+27)]:hidden" />
            <span className="hidden items-center gap-2 rounded-full bg-[#0e6a08] px-4 py-2 text-sm sm:flex">
              <span className="size-2 rounded-full bg-white" />Listening
            </span>
          </div>
          <div className="mt-5 grid gap-3 text-body">
            <div className="max-w-xl rounded-card rounded-tl-md bg-white/10 px-5 py-4">
              <p className="text-sm text-silver">Priya</p>
              <p className="mt-1">How did you stop the retries from charging a customer twice?</p>
            </div>
            <div className="ml-auto max-w-xl rounded-card rounded-tr-md bg-white px-5 py-4 text-ink">
              <p className="text-sm text-charcoal">You, live captions</p>
              <p className="mt-1">
                {SAID}{' '}
                {LIVE.split(' ').map((word, i) => (
                  <motion.span key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2, delay: 1 + i * 0.14 }}>{word} </motion.span>
                ))}
              </p>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
            <span className="rounded-full bg-white px-6 py-3 font-semibold text-ink">I'm done</span>
            <span className="rounded-full border border-white/30 px-5 py-3">Pause</span>
            <span className="rounded-full border border-white/30 px-5 py-3">Repeat question</span>
          </div>
        </div>
      </motion.div>
      <Float progress={progress} travel={70} delay={0.6} className="top-16 left-0 w-40 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-vivid-amber shadow-[0_8px_24px_rgb(255_152_3/0.5)]">
          <svg viewBox="0 0 24 24" className="size-7 text-ink" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z" />
          </svg>
        </span>
        <p className="mt-4 font-semibold">Pausing to think is fine</p>
      </Float>
      <Float progress={progress} travel={-70} delay={0.8} className="top-40 right-0 w-40">
        <p className="text-sm text-silver">In your report</p>
        <p className="mt-1 font-semibold">Specificity and ownership</p>
        <span className="mt-3 flex gap-1">{[1, 2, 3, 4, 5].map((n) => <span key={n} className="h-2 flex-1 rounded-full bg-vivid-amber" />)}</span>
        <p className="mt-2 text-sm">5 out of 5</p>
      </Float>
    </div>
  )
}

/** A card beside the window, on screens with room for it. It drifts `travel` pixels up or down as the page scrolls. */
function Float({ progress, travel, delay, className, children }: { progress: MotionValue<number>; travel: number; delay: number; className: string; children: ReactNode }) {
  const still = useReducedMotion()
  const y = useTransform(progress, [0, 1], [travel / 2, -travel / 2])
  return (
    <motion.div style={still ? undefined : { y }} className={`absolute hidden xl:block ${className}`}>
      <motion.div {...arrive(delay)} className="rounded-card border border-white/20 bg-ink/85 p-5 shadow-[0_0_0_5px_rgb(255_255_255/0.1),0_20px_40px_rgb(19_21_21/0.3)]">{children}</motion.div>
    </motion.div>
  )
}
