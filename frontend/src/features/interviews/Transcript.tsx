import type { TranscriptTurn } from './interviewsApi'
import { turnAnchor } from './labels'

/** Both sides of the interview as text (FR-44). */
export function Transcript({ turns }: { turns: TranscriptTurn[] }) {
  return (
    <section aria-labelledby="transcript-heading" className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 id="transcript-heading" className="font-semibold text-slate-900">Transcript</h2>
      {turns.length === 0 ? (
        <p className="mt-1 text-sm text-slate-600">The transcript appears here after the interview.</p>
      ) : (
        <ol className="mt-3 flex flex-col gap-1">
          {turns.map((turn) => (
            <li key={turn.seq} id={turnAnchor(turn.seq)}
              className="-mx-2 scroll-mt-6 rounded-md px-2 py-1 text-sm target:bg-amber-100">
              <span className="font-medium text-slate-900">{turn.speaker === 'CANDIDATE' ? 'You' : 'Interviewer'}: </span>
              <span className="text-slate-700">{turn.text}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
