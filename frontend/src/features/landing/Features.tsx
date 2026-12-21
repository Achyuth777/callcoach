import { FollowUpCard, PaceCard, PauseCard, PersonaCard, ReportCard } from './FeatureCards'
import { Label } from './parts'
import { Reveal, RevealGroup } from './Reveal'
import { H2, SECTION } from './styles'

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className={SECTION}>
      <RevealGroup className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <Reveal><Label>Practice with pressure</Label></Reveal>
          <Reveal className="mt-4 max-w-xl"><h2 id="features-title" className={H2}>It listens, then asks the harder question</h2></Reveal>
        </div>
        <Reveal className="max-w-[25rem]">
          <p className="text-body text-charcoal">
            You can’t memorise your way through a follow-up question. Here you meet plenty of them, in a spoken interview where nothing is at stake.
          </p>
        </Reveal>
      </RevealGroup>
      <div className="mt-12 grid gap-7.5 md:grid-cols-2">
        <FollowUpCard />
        <PaceCard />
        <PersonaCard />
        <ReportCard />
        <PauseCard />
      </div>
    </section>
  )
}
