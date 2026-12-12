import type { LiveState } from './liveState'
import { median, type TurnTiming } from './responseTiming'

type Phase = 'speaking' | 'thinking' | 'listening' | 'your-turn' | 'paused' | 'waiting'

const DOTS: Record<Phase, string> = {
  speaking: 'bg-indigo-500',
  thinking: 'bg-amber-500 animate-pulse',
  listening: 'bg-emerald-500 animate-pulse',
  'your-turn': 'bg-emerald-500',
  paused: 'bg-slate-400',
  waiting: 'bg-slate-300',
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
  const [phase, text] = describe(state, interviewer, voiceBusy, voiceOn, mode, micOpen)
  return (
    <p role="status" className="flex items-center gap-2 text-sm font-medium text-slate-800">
      <span aria-hidden="true" className={`inline-block h-2.5 w-2.5 rounded-full ${DOTS[phase]}`} />
      {text}
    </p>
  )
}

function describe(
  state: LiveState,
  interviewer: string,
  voiceBusy: boolean,
  voiceOn: boolean,
  mode: 'speech' | 'typed',
  micOpen: boolean,
): [Phase, string] {
  if (state.session === 'PAUSED') return ['paused', 'Paused. The clock is stopped.']
  if (state.session === 'THINKING') return ['thinking', `${interviewer} is thinking…`]
  if (voiceBusy || state.session === 'INTERVIEWER_SPEAKING') {
    return ['speaking', voiceOn ? `${interviewer} is speaking` : `${interviewer} is asking…`]
  }
  if (state.session === 'LISTENING') {
    if (mode === 'typed') return ['your-turn', 'Your turn. Type your answer below.']
    return micOpen
      ? ['listening', "Listening. Speak your answer; it ends when you pause, or click I'm done."]
      : ['your-turn', 'Your turn. Opening the microphone…']
  }
  return ['waiting', '']
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`

/** Response times measured in this browser, per turn: where the wait between answer and reply goes. */
export function TimingPanel({ timings }: { timings: TurnTiming[] }) {
  if (timings.length === 0) return null
  const last = timings[timings.length - 1]
  const typical = median(timings.map((t) => t.totalMs))
  const ended = { silence: 'your pause', done: "I'm done", typed: 'typed answer' }[last.endedBy]
  return (
    <details className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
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
      <p className="mt-2 text-xs text-slate-600">
        Measured in this browser, from the end of your answer to the interviewer starting to reply. The target is
        under 4 s.
      </p>
    </details>
  )
}
