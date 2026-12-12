import globe from './globe.webp'
import { Label } from './parts'
import { Reveal } from './Reveal'
import { H2, SECTION } from './styles'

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
        <Label>No appointment, no travel</Label>
        <h2 id="anywhere-title" className={`${H2} mt-4 max-w-2xl`}>An interviewer wherever you are</h2>
        <Reveal className="mt-8 w-[135%] max-w-[76rem] sm:w-full">
          <img src={globe} alt="The Earth rising above a layer of clouds" width={1500} height={620} loading="lazy" className="soft-edges w-full" />
        </Reveal>
        <dl className="relative -mt-8 grid w-full max-w-[53rem] grid-cols-3 gap-4 sm:-mt-20 lg:-mt-28">
          {FACTS.map(({ value, unit, label, color }, i) => (
            <Reveal key={label} index={i} className="flex flex-col-reverse justify-end gap-2">
              <dt className="text-charcoal sm:text-body">{label}</dt>
              <dd className="font-display text-h3 leading-none font-semibold whitespace-nowrap sm:text-h1">
                {value}{unit && <span className={`text-xl sm:text-h3 ${color}`}> {unit}</span>}
              </dd>
            </Reveal>
          ))}
        </dl>
      </div>
    </section>
  )
}
