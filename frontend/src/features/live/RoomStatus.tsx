import type { LiveState } from './liveState'
import { describeTurn, type TurnPhase } from './turnPhase'
import { median, type TurnTiming } from './responseTiming'


const DOTS: Record<TurnPhase, string> = {
  speaking: 'bg-vivid-amber',
  thinking: 'bg-amber-500 animate-pulse',
  listening: 'bg-vivid-green animate-pulse',
  'your-turn': 'bg-vivid-green',
  paused: 'bg-white/50',
  waiting: 'bg-white/30',
}

/** Who has the turn, always visible (FR-23: speaking, listening, thinking, idle). */
export function TurnIndicator({ state, interviewer, voiceBusy, voiceOn, mode, micOpen }: {
  state: LiveState
  interviewer: string
  /** The interviewer voice is still playing (it can outlast the server's SPEAKING state). */
  voiceBusy: boolean
  voiceOn: boolean
  mode: 'speech' | 'typed'
  micOpen: boolean
}) {
  const [phase, text] = describeTurn(state, interviewer, voiceBusy, voiceOn, mode, micOpen)
  return (
    <p role="status" className="flex items-center gap-2 text-sm font-medium text-white">
      <span aria-hidden="true" className={`inline-block h-2.5 w-2.5 rounded-full ${DOTS[phase]}`} />
      {text}
    </p>
  )
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`

/** Response times measured in this browser, per turn: where the wait between answer and reply goes. */
export function TimingPanel({ timings }: { timings: TurnTiming[] }) {
  if (timings.length === 0) return null
  const last = timings[timings.length - 1]
  const typical = median(timings.map((t) => t.totalMs))
  const ended = { silence: 'your pause', done: "I'm done", typed: 'typed answer' }[last.endedBy]
  return (
    <details className="rounded-2xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-white">
      <summary className="cursor-pointer select-none">
        Response time: {seconds(last.totalMs)} last reply
        {timings.length > 1 && typical !== null && ` · ${seconds(typical)} typical over ${timings.length}`}
      </summary>
      <dl className="mt-2 grid grid-cols-[auto_auto] gap-x-6 gap-y-1">
        <dt>Answer ended by</dt><dd>{ended}</dd>
        <dt>Pause detection</dt><dd>{seconds(last.detectMs)}</dd>
        <dt>Speech recognition</dt><dd>{seconds(last.recognitionMs)}</dd>
        <dt>Server</dt><dd>{seconds(last.serverMs)}</dd>
        <dt>Interviewer reply (first words)</dt><dd>{seconds(last.replyMs)}</dd>
        <dt>Voice start</dt><dd>{last.voiceMs === null ? 'not spoken' : seconds(last.voiceMs)}</dd>
      </dl>
      <p className="mt-2 text-xs text-silver">
        Measured in this browser, from the end of your answer to the interviewer starting to reply. The target is
        under 4 s.
      </p>
    </details>
  )
}
