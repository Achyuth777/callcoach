import { AnimatePresence, motion, useIsPresent } from 'motion/react'
import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { TRACKS, type Track } from './content'
import { Label } from './parts'
import { Reveal } from './Reveal'
import { H2, WIDTH } from './styles'
import { ENTER, SLIDE } from './timing'

export function Tracks() {
  return (
    <section aria-labelledby="tracks-title" className={`${WIDTH} py-16 lg:py-24`}>
      <div className="flex flex-col items-center rounded-card bg-white px-5 py-14 sm:px-10 lg:px-25 lg:py-24">
        <Reveal><Label>Four spoken tracks</Label></Reveal>
        <Reveal index={1} className="mt-4 max-w-2xl"><h2 id="tracks-title" className={`${H2} text-center`}>Practise the round you’re worried about</h2></Reveal>
        <TrackTabs />
      </div>
    </section>
  )
}

/** An example question and the full rubric of each interview type. */
export function TrackTabs() {
  const id = useId()
  const [selected, setSelected] = useState(0)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const track = TRACKS[selected]

  function handleKey(event: KeyboardEvent) {
    const last = TRACKS.length - 1
    const next = {
      ArrowRight: selected === last ? 0 : selected + 1,
      ArrowLeft: selected === 0 ? last : selected - 1,
      Home: 0,
      End: last,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setSelected(next)
    tabs.current[next]?.focus()
  }

  return (
    <>
      <div role="tablist" aria-label="Interview types" className="relative isolate mt-10 flex flex-wrap justify-center gap-3 sm:gap-5">
        {TRACKS.map(({ name }, i) => (
          <button key={name} type="button" role="tab" id={`${id}-tab-${i}`} aria-controls={`${id}-panel`}
            aria-selected={i === selected} tabIndex={i === selected ? 0 : -1}
            ref={(element) => { tabs.current[i] = element }}
            onClick={() => setSelected(i)} onKeyDown={handleKey}
            className="relative cursor-pointer rounded-chip border border-mist bg-paper px-5 py-3.5 leading-none text-charcoal hover:text-ink aria-selected:text-ink">
            {i === selected && (
              <motion.span layoutId="active-track-tab" transition={SLIDE}
                className="absolute -inset-px rounded-chip border border-ink bg-mist" />
            )}
            {/* Above the highlight, also while it slides past. */}
            <span className="relative z-10">{name}</span>
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${selected}`} tabIndex={0}
        className="mt-8 grid w-full rounded-card bg-[radial-gradient(90%_120%_at_0%_0%,#5c2408_0%,#24100a_50%,#131515_100%)] p-6 text-white sm:p-10 lg:min-h-115">
        <AnimatePresence initial={false}><TrackDetails key={track.name} track={track} /></AnimatePresence>
      </div>
    </>
  )
}

/** The old and the new track share one grid cell while they fade, so the new one is there at once for screen readers. */
function TrackDetails({ track }: { track: Track }) {
  const present = useIsPresent()
  return (
    <motion.div aria-hidden={!present || undefined} className="col-start-1 row-start-1 grid gap-10 lg:grid-cols-[6fr_5fr]"
      initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0, transition: { ...ENTER, delay: 0.08 } }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}>
      <div className="flex flex-col justify-between gap-10">
        <p className="max-w-sm text-body text-mist">{track.summary}</p>
        <div>
          <p className="text-sm text-mist">{track.interviewer} might ask</p>
          <p className="mt-3 font-display text-h6 font-medium text-balance sm:text-[1.75rem]">“{track.question}”</p>
        </div>
      </div>
      <div className="self-end rounded-card border border-white/20 bg-ink/60 p-6">
        <p className="font-semibold">Scored from 1 to 5 on</p>
        <ul className="mt-4 divide-y divide-white/15">
          {track.rubric.map((criterion) => <li key={criterion} className="py-2.5 text-mist">{criterion}</li>)}
        </ul>
      </div>
    </motion.div>
  )
}
