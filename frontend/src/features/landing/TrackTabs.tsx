import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { TRACKS } from './content'
import { Label } from './parts'
import { H2, WIDTH } from './styles'

export function Tracks() {
  return (
    <section aria-labelledby="tracks-title" className={`${WIDTH} py-16 lg:py-24`}>
      <div className="flex flex-col items-center rounded-card bg-white px-5 py-14 sm:px-10 lg:px-25 lg:py-24">
        <Label>Four spoken tracks</Label>
        <h2 id="tracks-title" className={`${H2} mt-4 max-w-2xl text-center`}>Practise the round you’re worried about</h2>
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
      <div role="tablist" aria-label="Interview types" className="mt-10 flex flex-wrap justify-center gap-3 sm:gap-5">
        {TRACKS.map(({ name }, i) => (
          <button key={name} type="button" role="tab" id={`${id}-tab-${i}`} aria-controls={`${id}-panel`}
            aria-selected={i === selected} tabIndex={i === selected ? 0 : -1}
            ref={(element) => { tabs.current[i] = element }}
            onClick={() => setSelected(i)} onKeyDown={handleKey}
            className="cursor-pointer rounded-chip border border-mist bg-paper px-5 py-3.5 leading-none text-charcoal transition-colors hover:text-ink aria-selected:border-ink aria-selected:bg-mist aria-selected:text-ink">
            {name}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${selected}`} tabIndex={0}
        className="mt-8 grid w-full gap-10 rounded-card bg-[radial-gradient(90%_120%_at_0%_0%,#5c2408_0%,#24100a_50%,#131515_100%)] p-6 text-white sm:p-10 lg:min-h-115 lg:grid-cols-[6fr_5fr]">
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
      </div>
    </>
  )
}
