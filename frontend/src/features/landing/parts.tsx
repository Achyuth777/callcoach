import type { ReactNode } from 'react'

/** The small outlined label above a section's heading. */
export function Label({ children }: { children: ReactNode }) {
  return <p className="w-fit rounded-full border border-ink/10 bg-white px-5 py-2 text-sm">{children}</p>
}

const ICONS = {
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  mic: 'M12 4a2.5 2.5 0 0 0-2.5 2.5v5a2.5 2.5 0 0 0 5 0v-5A2.5 2.5 0 0 0 12 4ZM6 11.5a6 6 0 0 0 12 0M12 17.5V21',
  quote: 'M5 7h14M5 12h14M5 17h7M15.5 17l1.8 1.8L21 15',
  chat: 'M5 5h14v10H11l-4 4v-4H5Z',
}
const GLOWS = {
  blue: 'bg-vivid-blue shadow-[0_10px_20px_rgb(0_34_255/0.35)]',
  purple: 'bg-vivid-purple shadow-[0_10px_20px_rgb(144_0_255/0.35)]',
  green: 'bg-vivid-green shadow-[0_10px_20px_rgb(18_167_10/0.35)]',
  orange: 'bg-vivid-orange shadow-[0_10px_20px_rgb(255_76_0/0.35)]',
}

/** A white line icon on a round, softly glowing colour. */
export function GlowIcon({ icon, glow }: { icon: keyof typeof ICONS; glow: keyof typeof GLOWS }) {
  return (
    <span aria-hidden="true" className={`grid size-12.5 shrink-0 place-items-center rounded-full text-white ${GLOWS[glow]}`}>
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={ICONS[icon]} />
      </svg>
    </span>
  )
}

const MONOGRAMS = { Alex: 'bg-vivid-amber', Priya: 'bg-white' }

/** Stands for an interviewer: an initial, never a face. */
export function Monogram({ name }: { name: keyof typeof MONOGRAMS }) {
  return (
    <span aria-hidden="true" className={`grid size-12.5 shrink-0 place-items-center rounded-full font-display text-h6 font-semibold text-ink ${MONOGRAMS[name]}`}>
      {name[0]}
    </span>
  )
}

/** Title and text at the top of a feature card. */
export function CardText({ title, children, dark = false }: { title: string; children: ReactNode; dark?: boolean }) {
  return (
    <div>
      <h3 className={`font-display text-h6 font-semibold ${dark ? 'text-white' : ''}`}>{title}</h3>
      <p className={`mt-1.5 max-w-md text-body ${dark ? 'text-mist' : 'text-charcoal'}`}>{children}</p>
    </div>
  )
}
