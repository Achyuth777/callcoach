import type { BehaviourPhase } from '../avatar/behaviourController'
import type { LiveState } from './liveState'

export interface AvatarPhase {
  phase: BehaviourPhase
  /** The opening turn: the interviewer smiles while greeting (PRD §9). */
  greeting: boolean
}

/**
 * What the interviewer is doing on screen. The local voice decides "speaking": it can outlast the server's
 * INTERVIEWER_SPEAKING state (the server moves on once the text is complete, the voice once it has been heard).
 */
export function avatarPhase(state: LiveState, voiceBusy: boolean): AvatarPhase {
  const interviewerTurns = state.turns.filter((t) => t.speaker === 'INTERVIEWER').length
  if (state.session === 'PAUSED' || state.endedReason) return { phase: 'idle', greeting: false }
  if (voiceBusy || state.session === 'INTERVIEWER_SPEAKING') {
    return { phase: 'speaking', greeting: interviewerTurns <= 1 }
  }
  if (state.session === 'THINKING') return { phase: 'thinking', greeting: false }
  if (state.session === 'LISTENING') return { phase: 'listening', greeting: false }
  return { phase: 'idle', greeting: false }
}
