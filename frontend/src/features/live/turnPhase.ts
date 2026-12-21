import type { LiveState } from './liveState'

export type TurnPhase = 'speaking' | 'thinking' | 'listening' | 'your-turn' | 'paused' | 'waiting'

/** Who has the turn, and the sentence that says so. */
export function describeTurn(
  state: LiveState,
  interviewer: string,
  voiceBusy: boolean,
  voiceOn: boolean,
  mode: 'speech' | 'typed',
  micOpen: boolean,
): [TurnPhase, string] {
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
