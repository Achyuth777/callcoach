import type { ConnectionStatus } from './liveConnection'
import type { EndReason, ServerMessage, SessionState, Speaker } from './protocol'

export interface LiveTurn {
  turnId: string
  speaker: Speaker
  text: string
  /** Interviewer text still arriving. */
  streaming: boolean
}

export interface LiveError {
  code: string
  retryable: boolean
  message: string
}

export interface LiveState {
  connection: ConnectionStatus
  /** Null until the first snapshot arrives. */
  session: SessionState | null
  turns: LiveTurn[]
  elapsedSeconds: number
  remainingSeconds: number
  error: LiveError | null
  /** The last reply failed: offer "Try again" ({@code reply.retry}). */
  canRetryReply: boolean
  endedReason: EndReason | null
}

export type LiveAction =
  | { kind: 'server'; message: ServerMessage }
  | { kind: 'connection'; status: ConnectionStatus }
  | { kind: 'tick' }
  | { kind: 'sent' }
  | { kind: 'not-sent' }

export const initialLiveState: LiveState = {
  connection: 'connecting',
  session: null,
  turns: [],
  elapsedSeconds: 0,
  remainingSeconds: 0,
  error: null,
  canRetryReply: false,
  endedReason: null,
}

/** States in which the interview clock runs (the server's clock is the truth; this only fills the gaps). */
const CLOCK_RUNS: ReadonlySet<SessionState> = new Set(['THINKING', 'INTERVIEWER_SPEAKING', 'LISTENING'])

export function clockRuns(state: LiveState): boolean {
  return state.session !== null && CLOCK_RUNS.has(state.session) && state.connection === 'open'
}

export function liveReducer(state: LiveState, action: LiveAction): LiveState {
  switch (action.kind) {
    case 'connection':
      return { ...state, connection: action.status }
    case 'tick':
      return clockRuns(state)
        ? { ...state, elapsedSeconds: state.elapsedSeconds + 1, remainingSeconds: Math.max(0, state.remainingSeconds - 1) }
        : state
    case 'sent':
      return { ...state, error: null, canRetryReply: false }
    case 'not-sent':
      return { ...state, error: { code: 'NOT_CONNECTED', retryable: true, message: 'Not connected. Wait for the connection to come back, then try again.' } }
    case 'server':
      return onServerMessage(state, action.message)
  }
}

function onServerMessage(state: LiveState, message: ServerMessage): LiveState {
  switch (message.type) {
    case 'session.snapshot':
      return {
        ...state,
        session: message.state,
        turns: message.turns.map((t) => ({ ...t, streaming: t.streaming ?? false })),
        elapsedSeconds: message.elapsedSeconds,
        remainingSeconds: message.remainingSeconds,
        // A snapshot follows every (re)connect: old errors are over. A failed reply stays, with its "Try again".
        error: state.canRetryReply ? state.error : null,
      }
    case 'state':
      return { ...state, session: message.value }
    case 'timer':
      return { ...state, elapsedSeconds: message.elapsedSeconds, remainingSeconds: message.remainingSeconds }
    case 'transcript.final':
      if (state.turns.some((t) => t.turnId === message.turnId)) return state
      return { ...state, turns: [...state.turns, { turnId: message.turnId, speaker: 'CANDIDATE', text: message.text, streaming: false }] }
    case 'interviewer.text': {
      const existing = state.turns.find((t) => t.turnId === message.turnId)
      if (!existing) {
        return { ...state, turns: [...state.turns, { turnId: message.turnId, speaker: 'INTERVIEWER', text: message.delta, streaming: true }] }
      }
      // A finished turn sent again is a repeat (question.repeat): it replaces the text instead of adding to it.
      const text = existing.streaming ? existing.text + message.delta : message.delta
      return { ...state, turns: state.turns.map((t) => (t === existing ? { ...t, text, streaming: true } : t)) }
    }
    case 'interviewer.text_end':
      return {
        ...state,
        turns: state.turns.map((t) => (t.turnId === message.turnId ? { ...t, text: t.text.trim(), streaming: false } : t)),
      }
    case 'error':
      return {
        ...state,
        error: { code: message.code, retryable: message.retryable, message: message.message },
        canRetryReply: message.code === 'LLM_UNAVAILABLE' || state.canRetryReply,
      }
    case 'session.ended':
      return { ...state, session: 'ENDED', endedReason: message.reason, canRetryReply: false }
    case 'pong':
      return state
  }
}
