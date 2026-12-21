import { motion, useReducedMotion } from 'motion/react'
import { useId } from 'react'
import { TRACKS, TREND } from './content'
import { RollingNumber } from './RollingNumber'
import { FILL, STEP } from './timing'

const SCORES = [4, 5, 4, 4, 4]
const ONCE = { once: true, amount: 0.4 } as const
const X = TREND.map((_, i) => 6 + i * 45.6)
const Y = TREND.map((score) => 100 - ((score - 2.4) / 2) * 90)
/** A soft curve through the scores. */
const LINE = X.map((x, i) => (i === 0 ? `M${x} ${Y[i]}` : `C${x - 22} ${Y[i - 1]} ${x - 22} ${Y[i]} ${x} ${Y[i]}`)).join('')

/** An example report as a phone shows it. It fills its parent, and its chart and scores fill in once it is in view. */
export function ReportScreen({ short = false }: { short?: boolean }) {
  const still = useReducedMotion()
  const area = useId()
  const last = TREND.length - 1
  return (
    <div className="size-full bg-paper text-left text-ink">
      <div className="rounded-b-[1.75rem] bg-[linear-gradient(160deg,#131515_40%,#2a1c14_100%)] px-5 pt-3 pb-5 text-white">
        <div className="flex items-center justify-between text-sm">
          <span className="w-14 tabular-nums">19:02</span>
          <span className="h-6.5 w-22 rounded-full bg-black" />
          <svg viewBox="0 0 56 14" className="w-14" fill="currentColor">
            <path d="M12 9h3v4h-3zM17 6h3v7h-3zM22 4h3v9h-3zM27 1h3v12h-3z" /><rect x="36" y="2" width="18" height="10" rx="3" />
          </svg>
        </div>
        <p className="mt-5 font-display text-xl font-semibold">Your report</p>
        <p className="text-sm text-silver">Behavioural, with Priya</p>
        <div className="mt-4 rounded-card border border-white/10 bg-white/5 p-4">
          <div className="flex items-baseline justify-between text-sm text-silver">
            <p className="font-display text-h3 leading-none font-semibold text-white">
              <RollingNumber value="4" />.<RollingNumber value="2" /><span className="font-body text-sm text-silver"> / 5</span>
            </p>
            Six interviews
          </div>
          <svg viewBox="0 0 240 112" className="mt-3 w-full overflow-visible" fill="none">
            <defs>
              <linearGradient id={area} x2="0" y2="1"><stop stopColor="#ff4c00" stopOpacity="0.65" /><stop offset="1" stopColor="#ff4c00" stopOpacity="0" /></linearGradient>
            </defs>
            {X.map((x) => <path key={x} d={`M${x} 4V108`} stroke="#fff" strokeOpacity="0.12" strokeDasharray="3 4" />)}
            <motion.path d={`${LINE}V110H${X[0]}Z`} fill={`url(#${area})`} initial={{ opacity: still ? 1 : 0 }} whileInView={{ opacity: 1 }} viewport={ONCE}
              transition={{ duration: 0.8, delay: 0.6 }} />
            <motion.path d={LINE} stroke="#ff4c00" strokeWidth="2.5" strokeLinecap="round" initial={{ pathLength: still ? 1 : 0 }} whileInView={{ pathLength: 1 }} viewport={ONCE}
              transition={{ ...FILL, delay: 0.2 }} />
            <motion.circle cx={X[last]} cy={Y[last]} r="5" fill="#131515" stroke="#fff" strokeWidth="3.5" initial={{ opacity: still ? 1 : 0 }} whileInView={{ opacity: 1 }} viewport={ONCE}
              transition={{ duration: 0.3, delay: 1.1 }} />
          </svg>
        </div>
      </div>
      <div className="p-4 sm:p-5">
        {!short && (
          <div className="mb-5 grid grid-cols-2 gap-3">
            <Tile value="132" label="words a minute" />
            <Tile value="3" label="long pauses" />
          </div>
        )}
        <p className="font-semibold">Scores</p>
        <motion.div initial={still ? 'full' : 'empty'} whileInView="full" viewport={ONCE} className="mt-2 rounded-card bg-white px-4 py-1.5 shadow-float">
          {TRACKS[2].rubric.map((criterion, row) => (
            <div key={criterion} className="flex items-center justify-between gap-3 py-2 text-sm leading-tight">
              {criterion}
              <span className="flex shrink-0 gap-0.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <span key={n} className="h-1.5 w-3 overflow-hidden rounded-full bg-mist">
                    {n <= SCORES[row] && (
                      <motion.span className="block size-full origin-left bg-vivid-orange" variants={{ empty: { scaleX: 0 }, full: { scaleX: 1 } }}
                        transition={{ duration: 0.18, delay: 0.3 + row * STEP + n * 0.12 }} />
                    )}
                  </span>
                ))}
              </span>
            </div>
          ))}
        </motion.div>
        <div className="mt-3 rounded-card bg-mist px-4 py-3.5 text-sm">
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
      <span className="font-display text-xl font-semibold"><RollingNumber value={value} delay={0.3} /></span>
      <span className="text-xs leading-tight text-charcoal">{label}</span>
    </div>
  )
}
