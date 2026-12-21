import { motion } from 'motion/react'
import { useId, useState } from 'react'
import { QUESTIONS } from './content'
import { GlowIcon, Label } from './parts'
import { Reveal } from './Reveal'
import { RollingText } from './RollingText'
import { ROLLING } from './StartLink'
import { BUTTON, H2, SECTION } from './styles'
import { SLIDE } from './timing'

export function Faq() {
  const id = useId()
  const [open, setOpen] = useState<number | undefined>(0)
  return (
    <section id="faq" aria-labelledby="faq-title" className={SECTION}>
      <div className="grid gap-10 lg:grid-cols-[5fr_8fr] lg:gap-20">
        <div className="flex flex-col justify-between gap-10">
          <div>
            <Reveal><Label>Common questions</Label></Reveal>
            <Reveal index={1} className="mt-4"><h2 id="faq-title" className={H2}>Frequently asked questions</h2></Reveal>
          </div>
          <div className="rounded-card bg-white p-7.5">
            <GlowIcon icon="chat" glow="orange" />
            <h3 className="mt-7.5 font-display text-h6 font-semibold">Can’t find your answer?</h3>
            <motion.a href="https://github.com/Achyuth777/callcoach/issues" {...ROLLING} className={`${BUTTON} mt-4 w-full`}><RollingText>Ask on GitHub</RollingText></motion.a>
          </div>
        </div>
        <div className="grid content-start gap-2.5">
          {QUESTIONS.map(({ question, answer }, i) => (
            <Reveal key={question} index={i} className="rounded-card bg-white shadow-float">
              <h3 className="font-display text-xl font-semibold sm:text-h6">
                <button type="button" aria-expanded={i === open} aria-controls={`${id}-${i}`} onClick={() => setOpen(i === open ? undefined : i)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-card p-5 text-left">
                  {question}
                  <motion.span aria-hidden="true" initial={false} animate={{ rotate: i === open ? 45 : 0 }} transition={SLIDE} className="grid size-8.5 shrink-0 place-items-center rounded-full bg-mist">
                    <svg viewBox="0 0 16 16" className="size-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M8 2v12M2 8h12" /></svg>
                  </motion.span>
                </button>
              </h3>
              <motion.div id={`${id}-${i}`} inert={i !== open} initial={false} animate={{ height: i === open ? 'auto' : 0, opacity: i === open ? 1 : 0 }} transition={SLIDE} className="overflow-hidden">
                <p className="max-w-[38rem] px-5 pb-5 text-body text-charcoal">{answer}</p>
              </motion.div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
