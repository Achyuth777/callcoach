import type { ReactNode } from 'react'
import { PhoneNotice } from '../../components/PhoneNotice'
import { Waveform } from '../../components/Waveform'
import { Wordmark } from '../../components/Wordmark'

/** Frame of the pages outside the app: sign in, register, consent, loading and errors. */
export function AuthShell({ children, aside = false }: { children: ReactNode; aside?: boolean }) {
  return (
    <div className="studio flex min-h-screen flex-col">
      <PhoneNotice />
      <div className={`grid flex-1 ${aside ? 'lg:grid-cols-2' : ''}`}>
        <div className="flex flex-col px-6 sm:px-10">
          <header className="flex h-20 items-center"><Wordmark /></header>
          <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center pb-24 pt-8">{children}</main>
        </div>
        {aside && <ExampleQuestion />}
      </div>
    </div>
  )
}

function ExampleQuestion() {
  return (
    <aside aria-label="Example question" className="hidden hero-light flex-col justify-center px-16 py-16 lg:flex">
      <figure className="mx-auto w-full max-w-lg">
        <Waveform className="h-14 text-vivid-amber" />
        <blockquote className="mt-10 font-display text-3xl font-semibold leading-snug text-balance text-white">
          “Tell me about a decision you got wrong. How did you find out?”
        </blockquote>
        <figcaption className="mt-6 text-mist">The kind of question Priya asks. Try your answer here first.</figcaption>
      </figure>
    </aside>
  )
}
