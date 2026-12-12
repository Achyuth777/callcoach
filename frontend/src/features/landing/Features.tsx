import { Link } from 'react-router'
import { Waveform } from '../../components/Waveform'
import { CardText, Label, Monogram } from './parts'
import { Reveal } from './Reveal'
import { BUTTON_LIGHT, H2, SECTION, START } from './styles'

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className={SECTION}>
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <Label>Practice with pressure</Label>
          <h2 id="features-title" className={`${H2} mt-4 max-w-xl`}>It listens, then asks the harder question</h2>
        </div>
        <p className="max-w-[25rem] text-body text-charcoal">
          You can’t memorise your way through a follow-up question. Here you meet plenty of them, in a spoken interview where nothing is at stake.
        </p>
      </div>
      <div className="mt-12 grid gap-7.5 md:grid-cols-2">
        <FollowUpCard />
        <PaceCard />
        <PersonaCard />
      </div>
    </section>
  )
}

function FollowUpCard() {
  return (
    <Reveal as="article" className="flex flex-col justify-between gap-10 rounded-card bg-mist p-6 sm:p-10">
      <CardText title="Follow-ups from your own words">A vague answer gets a sharper question, just as it would in the room.</CardText>
      <div className="rounded-card bg-white p-5 text-body shadow-float sm:p-7">
        <p className="text-sm text-charcoal">You</p>
        <p className="mt-1 text-lead">
          We added a cache, and the page got{' '}
          <span className="font-semibold whitespace-nowrap underline decoration-vivid-orange decoration-[3px] underline-offset-[5px]">a lot faster</span>.
        </p>
        <div className="mt-7 rounded-[0.9375rem] bg-ink p-5 text-white">
          <div className="flex items-center justify-between gap-4 text-sm text-silver">
            Priya <Waveform bars={14} className="h-6 text-vivid-amber" />
          </div>
          <p className="mt-2 text-lead">How much faster? And how did you measure it?</p>
        </div>
      </div>
    </Reveal>
  )
}

const PACE = [
  { time: '00:00', what: 'Introductions', detail: 'The format', done: true },
  { time: '01:00', what: 'Your story', detail: 'First topic', done: true },
  { time: '03:00', what: 'Follow-ups', detail: 'Until it’s clear', done: false },
  { time: '05:30', what: 'Another story', detail: 'Next topic', done: false },
  { time: '09:00', what: 'Wrap-up', detail: 'Ends on time', done: false },
]

function PaceCard() {
  return (
    <Reveal as="article" index={1} className="flex flex-col justify-between gap-10 rounded-card bg-[radial-gradient(110%_80%_at_0%_100%,#1d5c14_0%,#0c2e08_45%,#061a04_100%)] p-6 sm:p-10">
      <CardText dark title="Paced like the real thing">The interviewer covers the planned topics and wraps up when your time is nearly over.</CardText>
      <div className="rounded-card border border-white/20 bg-ink/40 text-white">
        <div className="flex items-center justify-between gap-4 border-b border-white/20 px-5 py-4">
          <p className="font-semibold">Behavioural, 10 min</p>
          <p className="text-sm text-mist">Example</p>
        </div>
        <ol className="grid gap-3 p-5">
          {PACE.map(({ time, what, detail, done }) => (
            <li key={time} className="grid grid-cols-[3rem_1fr] items-center gap-3">
              <span className="text-sm text-mist tabular-nums">{time}</span>
              <span className={`flex flex-wrap items-baseline justify-between gap-x-3 rounded-chip border border-white/20 px-4 py-2.5 ${done ? 'bg-[#0e6a08]' : 'bg-ink/50'}`}>
                {what}<span className="text-sm text-mist">{detail}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </Reveal>
  )
}

function PersonaCard() {
  return (
    <Reveal as="article" className="on-dark grid gap-10 rounded-card bg-[radial-gradient(60%_120%_at_45%_0%,#143a45_0%,#0c1719_55%,#0a0b0b_100%)] p-6 sm:p-10 md:col-span-2 lg:grid-cols-[4fr_7fr]">
      <div className="flex flex-col items-start justify-between gap-8">
        <CardText dark title="Choose who sits across the table">Warm up with Alex. Go to Priya when you want to be tested.</CardText>
        <Link to={START} className={BUTTON_LIGHT}>Pick your interviewer</Link>
      </div>
      <ul className="grid gap-5 sm:grid-cols-2">
        <Persona name="Alex" style="Friendly and encouraging" line="Take a moment. What made you choose that?"
          text="Gives you time to think and helps you get back on track." />
        <Persona name="Priya" style="Demanding and probing" line="That’s the what. I asked about the why."
          text="Direct and rigorous, like a tough real interview." />
      </ul>
    </Reveal>
  )
}

function Persona({ name, style, line, text }: { name: 'Alex' | 'Priya'; style: string; line: string; text: string }) {
  return (
    <li className="flex flex-col rounded-card border border-white/20 bg-white/5 p-6 text-white">
      <div className="flex items-center gap-4">
        <Monogram name={name} />
        <div>
          <h4 className="text-body font-semibold">{name}</h4>
          <p className="text-sm text-silver">{style}</p>
        </div>
      </div>
      <p className="mt-8 font-display text-xl leading-snug font-medium text-balance">“{line}”</p>
      <p className="mt-auto pt-8 text-silver">{text}</p>
    </li>
  )
}
