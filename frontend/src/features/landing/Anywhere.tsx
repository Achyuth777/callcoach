import { Earth } from './Earth'
import { Label } from './parts'
import { Reveal } from './Reveal'
import { RollingNumber } from './RollingNumber'
import { H2, SECTION } from './styles'
import { STEP } from './timing'

/** Facts about the product (PRD §5), never invented numbers of users. */
const FACTS = [
  { value: '4', unit: '', label: 'interview types', color: '' },
  { value: '2', unit: '', label: 'interviewers', color: '' },
  { value: '45', unit: 'min', label: 'the longest interview', color: 'text-vivid-blue' },
]

export function Anywhere() {
  return (
    <section aria-labelledby="anywhere-title" className="overflow-x-clip">
      <div className={`${SECTION} flex flex-col items-center text-center`}>
        <Reveal><Label>No appointment, no travel</Label></Reveal>
        <Reveal index={1} className="mt-4 max-w-2xl"><h2 id="anywhere-title" className={H2}>An interviewer wherever you are</h2></Reveal>
        <div className="mt-8 w-[135%] max-w-[64rem] sm:w-full"><Earth /></div>
        <dl className="relative mt-6 grid w-full max-w-[53rem] grid-cols-3 gap-4">
          {FACTS.map(({ value, unit, label, color }, i) => (
            <Reveal key={label} index={i} className="flex flex-col-reverse justify-end gap-2">
              <dt className="text-charcoal sm:text-body">{label}</dt>
              <dd className="font-display text-h3 leading-none font-semibold whitespace-nowrap sm:text-h1">
                <RollingNumber value={value} delay={(i + 1) * STEP} />{unit && <span className={`text-xl sm:text-h3 ${color}`}> {unit}</span>}
              </dd>
            </Reveal>
          ))}
        </dl>
      </div>
    </section>
  )
}
