import { Link } from 'react-router'
import { GlowIcon, Label } from './parts'
import { Reveal } from './Reveal'
import setupForm from './setup-form.webp'
import { BUTTON, H2, SECTION, START } from './styles'

const STEPS = [
  { icon: 'sliders', glow: 'blue', title: 'Pick your interview', text: 'Choose the track, your role and level, the length, and Alex or Priya.' },
  { icon: 'mic', glow: 'purple', title: 'Speak live', text: 'Answer out loud and see your words as captions. You can type at any time.' },
  { icon: 'quote', glow: 'green', title: 'Review your report', text: 'Get a 1–5 score per criterion, with quotes checked against your transcript.' },
] as const

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-it-works-title" className={SECTION}>
      <div className="grid gap-10 lg:grid-cols-[5fr_7fr] lg:gap-13">
        <div className="flex flex-col items-start justify-between gap-10 lg:pb-25">
          <div>
            <Label>How it works</Label>
            <h2 id="how-it-works-title" className={`${H2} mt-4`}>Your first rehearsal takes ten minutes</h2>
          </div>
          <div>
            <p className="max-w-[25rem] text-body text-charcoal">Fill in one short form, check your microphone and start. Interviews last between 10 and 45 minutes.</p>
            <Link to={START} className={`${BUTTON} mt-8`}>Start Mock Interview</Link>
          </div>
        </div>
        <div className="h-96 overflow-hidden rounded-card bg-[linear-gradient(160deg,#8fb7cf_0%,#e9c3ae_55%,#f08a5b_100%)] pt-10 pl-6 sm:h-135 sm:pt-16 sm:pl-20">
          <img src={setupForm} width={1438} height={1505} loading="lazy"
            alt="The form for a new interview: interview type, target role, seniority, difficulty, duration and interviewer."
            className="w-165 max-w-none rounded-tl-card shadow-[0_20px_60px_rgb(19_21_21/0.35)]" />
        </div>
      </div>
      <ol className="mt-7.5 grid gap-7.5 md:grid-cols-3">
        {STEPS.map(({ icon, glow, title, text }, i) => (
          <Reveal as="li" key={title} index={i} className="flex min-h-66 flex-col justify-between gap-10 rounded-card bg-white p-7.5 shadow-float">
            <div className="flex items-start justify-between">
              <GlowIcon icon={icon} glow={glow} />
              <span aria-hidden="true" className="font-display text-h3 font-semibold text-silver">{i + 1}</span>
            </div>
            <div>
              <h3 className="font-display text-h6 font-semibold">{title}</h3>
              <p className="mt-2.5 text-body text-charcoal">{text}</p>
            </div>
          </Reveal>
        ))}
      </ol>
    </section>
  )
}
