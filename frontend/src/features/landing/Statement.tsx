import { photo } from './photos'
import { Reveal, RevealGroup } from './Reveal'
import { WIDTH } from './styles'

/** Who it is for (PRD §3). */
const PEOPLE = ['Graduates', 'Engineers changing jobs', 'Career switchers', 'Non-native speakers']

/** The scene each photo should show. Keep the descriptions true when you choose or change a photo. */
const SCENES = [
  { name: 'story-1', alt: 'A job interview: a man in a suit and tie answers while the interviewer, seen from behind, listens' },
  { name: 'story-2', alt: 'A woman with glasses sits at her laptop in the evening, concentrating' },
  { name: 'story-3', alt: 'A woman laughs at her laptop, at a desk by a bright window' },
] as const

export function Statement() {
  const scenes = SCENES.flatMap(({ name, alt }) => {
    const src = photo(name)
    return src ? [{ src, alt }] : []
  })
  return (
    <section aria-label="Who CallCoach is for" className={`${WIDTH} py-16 text-center lg:py-24`}>
      <RevealGroup>
        <Reveal>
          <p className="mx-auto max-w-[62rem] font-display text-[1.75rem] leading-tight font-semibold text-balance sm:text-h2">
            Reading answers is easy. Saying them to someone who asks “why?” is the part worth practising.
          </p>
        </Reveal>
        <Reveal className="mt-10"><p className="text-lead text-charcoal">Made for people with an interview coming up.</p></Reveal>
        <ul className="mt-4 flex flex-wrap justify-center gap-3.5">
          {PEOPLE.map((who) => <Reveal as="li" key={who} className="rounded-full bg-mist px-4 py-2 text-sm">{who}</Reveal>)}
        </ul>
      </RevealGroup>
      {scenes.length === SCENES.length && (
        <RevealGroup as="ul" className="mt-14 grid gap-5 sm:grid-cols-3 sm:gap-7.5">
          {scenes.map(({ src, alt }) => (
            <Reveal as="li" key={src} className="overflow-hidden rounded-card shadow-float">
              <img src={src} alt={alt} loading="lazy" className="aspect-[4/3] w-full object-cover" />
            </Reveal>
          ))}
        </RevealGroup>
      )}
    </section>
  )
}
