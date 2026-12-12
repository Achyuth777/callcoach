import { describe, expect, it } from 'vitest'
import { avatarPhase } from './avatarPhase'
import { initialLiveState, type LiveState, type LiveTurn } from './liveState'

const question = (turnId: string): LiveTurn => ({ turnId, speaker: 'INTERVIEWER', text: 'Q?', streaming: false })
const state = (session: LiveState['session'], turns: LiveTurn[] = []): LiveState => ({ ...initialLiveState, session, turns })

describe('avatarPhase', () => {
  it('maps the session to what the interviewer does', () => {
    expect(avatarPhase(state('READY'), false)).toEqual({ phase: 'idle', greeting: false })
    expect(avatarPhase(state('THINKING'), false).phase).toBe('thinking')
    expect(avatarPhase(state('LISTENING'), false).phase).toBe('listening')
    expect(avatarPhase(state('PAUSED'), true).phase).toBe('idle')
  })

  it('speaks while the server or the local voice is speaking; the first turn is a greeting', () => {
    expect(avatarPhase(state('INTERVIEWER_SPEAKING', [question('0')]), false)).toEqual({ phase: 'speaking', greeting: true })
    // The voice is still playing after the server has opened the candidate's turn.
    expect(avatarPhase(state('LISTENING', [question('0'), question('2')]), true)).toEqual({
      phase: 'speaking',
      greeting: false,
    })
  })
})
