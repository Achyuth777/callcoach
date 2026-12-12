import { QUESTIONS } from './content'
import { GlowIcon, Label } from './parts'
import { Reveal } from './Reveal'
import { BUTTON, H2, SECTION } from './styles'

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className={SECTION}>
      <div className="grid gap-10 lg:grid-cols-[5fr_8fr] lg:gap-20">
        <div className="flex flex-col justify-between gap-10">
          <div>
            <Label>Common questions</Label>
            <h2 id="faq-title" className={`${H2} mt-4`}>Frequently asked questions</h2>
          </div>
          <div className="rounded-card bg-white p-7.5">
            <GlowIcon icon="chat" glow="orange" />
            <h3 className="mt-7.5 font-display text-h6 font-semibold">Can’t find your answer?</h3>
            <a href="https://github.com/Achyuth777/callcoach/issues" className={`${BUTTON} mt-4 w-full`}>Ask on GitHub</a>
          </div>
        </div>
        <div className="grid content-start gap-2.5">
          {QUESTIONS.map(({ question, answer }, i) => (
            // The shared name lets the browser close the open answer when another one is opened.
            <Reveal key={question} index={i}>
              <details name="faq" open={i === 0} className="group rounded-card bg-white shadow-float">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-card p-5 [&::-webkit-details-marker]:hidden">
                  <h3 className="font-display text-xl font-semibold sm:text-h6">{question}</h3>
                  <span aria-hidden="true" className="grid size-8.5 shrink-0 place-items-center rounded-full bg-mist transition-transform group-open:rotate-45">
                    <svg viewBox="0 0 16 16" className="size-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M8 2v12M2 8h12" /></svg>
                  </span>
                </summary>
                <p className="max-w-[38rem] px-5 pb-5 text-body text-charcoal">{answer}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
