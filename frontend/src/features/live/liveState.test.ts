import { describe, expect, it } from 'vitest'
import { initialLiveState, liveReducer, type LiveAction, type LiveState } from './liveState'
import type { ServerMessage } from './protocol'

const server = (message: ServerMessage): LiveAction => ({ kind: 'server', message })
const run = (...actions: LiveAction[]): LiveState => actions.reduce(liveReducer, { ...initialLiveState, connection: 'open' })

describe('liveReducer', () => {
  it('builds the conversation from a snapshot, streamed text and transcripts', () => {
    const state = run(
      server({ type: 'session.snapshot', state: 'THINKING', turns: [], elapsedSeconds: 0, remainingSeconds: 600 }),
      server({ type: 'interviewer.text', turnId: '0', delta: 'Hello. ' }),
      server({ type: 'interviewer.text', turnId: '0', delta: 'Tell me about yourself?\n' }),
      server({ type: 'interviewer.text_end', turnId: '0', control: 'next_question' }),
      server({ type: 'transcript.final', turnId: '1', text: 'I build APIs.' }),
    )
    expect(state.turns).toEqual([
      { turnId: '0', speaker: 'INTERVIEWER', text: 'Hello. Tell me about yourself?', streaming: false },
      { turnId: '1', speaker: 'CANDIDATE', text: 'I build APIs.', streaming: false },
    ])
    expect(state.remainingSeconds).toBe(600)
  })

  it('continues a reply that was streaming when the connection dropped', () => {
    const state = run(
      server({ type: 'interviewer.text', turnId: '2', delta: 'Tell me ' }),
      server({
        type: 'session.snapshot', state: 'THINKING', elapsedSeconds: 5, remainingSeconds: 595,
        turns: [{ turnId: '2', speaker: 'INTERVIEWER', text: 'Tell me about a project ', streaming: true }],
      }),
      server({ type: 'interviewer.text', turnId: '2', delta: 'you are proud of.' }),
      server({ type: 'interviewer.text_end', turnId: '2', control: 'follow_up' }),
    )
    expect(state.turns).toEqual([
      { turnId: '2', speaker: 'INTERVIEWER', text: 'Tell me about a project you are proud of.', streaming: false },
    ])
  })

  it('replaces a repeated question instead of doubling it', () => {
    const state = run(
      server({ type: 'interviewer.text', turnId: '0', delta: 'Why?' }),
      server({ type: 'interviewer.text_end', turnId: '0', control: 'follow_up' }),
      server({ type: 'interviewer.text', turnId: '0', delta: 'Why?' }),
      server({ type: 'interviewer.text_end', turnId: '0', control: 'follow_up' }),
    )
    expect(state.turns).toHaveLength(1)
    expect(state.turns[0].text).toBe('Why?')
  })

  it('offers a retry after LLM_UNAVAILABLE until something is sent', () => {
    let state = run(server({ type: 'error', code: 'LLM_UNAVAILABLE', retryable: true, message: 'Try again.' }))
    expect(state.canRetryReply).toBe(true)
    expect(state.error?.message).toBe('Try again.')
    state = liveReducer(state, { kind: 'sent' })
    expect(state.canRetryReply).toBe(false)
    expect(state.error).toBeNull()
  })

  it('drops an old error after reconnecting, but keeps a failed reply that can be retried', () => {
    const snapshot = server({ type: 'session.snapshot', state: 'LISTENING', turns: [], elapsedSeconds: 1, remainingSeconds: 599 })
    expect(run({ kind: 'not-sent' }, snapshot).error).toBeNull()
    const failed = server({ type: 'error', code: 'LLM_UNAVAILABLE', retryable: true, message: 'Try again.' })
    expect(run(failed, snapshot).error?.message).toBe('Try again.')
  })

  it('runs the local clock only while the interview is live and connected', () => {
    const snapshot = (value: 'LISTENING' | 'PAUSED' | 'READY') =>
      server({ type: 'session.snapshot', state: value, turns: [], elapsedSeconds: 10, remainingSeconds: 590 })
    expect(run(snapshot('LISTENING'), { kind: 'tick' }).remainingSeconds).toBe(589)
    expect(run(snapshot('PAUSED'), { kind: 'tick' }).remainingSeconds).toBe(590)
    expect(run(snapshot('READY'), { kind: 'tick' }).remainingSeconds).toBe(590)
    expect(run(snapshot('LISTENING'), { kind: 'connection', status: 'reconnecting' }, { kind: 'tick' }).remainingSeconds).toBe(590)
  })

  it('records why the session ended', () => {
    const state = run(server({ type: 'session.ended', reason: 'TIME_LIMIT' }))
    expect(state.session).toBe('ENDED')
    expect(state.endedReason).toBe('TIME_LIMIT')
  })
})
