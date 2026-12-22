import { CARD, H2 } from '../../components/studio'
import type { TranscriptTurn } from './interviewsApi'
import { turnAnchor } from './labels'

/** Both sides of the interview as text (FR-44), as a conversation. */
export function Transcript({ turns }: { turns: TranscriptTurn[] }) {
  return (
    <section aria-labelledby="transcript-heading" className={CARD}>
      <h2 id="transcript-heading" className={H2}>Transcript</h2>
      {turns.length === 0 ? (
        <p className="mt-1 text-sm text-charcoal">The transcript appears here after the interview.</p>
      ) : (
        <ol className="mt-4 flex flex-col gap-3 rounded-2xl bg-paper p-3 sm:p-4">
          {turns.map((turn) => {
            const you = turn.speaker === 'CANDIDATE'
            return (
              <li key={turn.seq} id={turnAnchor(turn.seq)}
                className={`max-w-[85%] scroll-mt-24 rounded-2xl px-4 py-3 text-sm target:ring-2 target:ring-vivid-orange ${
                  you ? 'self-end rounded-tr-md bg-ink text-white' : 'self-start rounded-tl-md bg-white text-ink shadow-sm'
                }`}>
                <span className="block text-xs font-medium opacity-70">{you ? 'You' : 'Interviewer'}: </span>
                <span>{turn.text}</span>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
