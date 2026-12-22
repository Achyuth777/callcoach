// Message types for WSS /api/v1/interviews/{id}/live. Source of truth: contracts/realtime-protocol.md.

import type { SpeechTiming } from './voice/speechClock'

export type SessionState = 'READY' | 'THINKING' | 'INTERVIEWER_SPEAKING' | 'LISTENING' | 'PAUSED' | 'ENDED'
export type EndReason = 'CANDIDATE' | 'INTERVIEWER' | 'TIME_LIMIT' | 'ABANDONED' | 'FAILED'
export type Control = 'follow_up' | 'next_question' | 'wrap_up' | 'end'
export type Speaker = 'INTERVIEWER' | 'CANDIDATE'

export type ServerMessage =
  | { type: 'state'; value: SessionState }
  | { type: 'transcript.final'; turnId: string; text: string }
  | { type: 'interviewer.text'; turnId: string; delta: string }
  | { type: 'interviewer.text_end'; turnId: string; control: Control }
  | {
      type: 'session.snapshot'
      state: SessionState
      /** `streaming`: a reply still being written; the next `interviewer.text` continues it. */
      turns: { turnId: string; speaker: Speaker; text: string; streaming?: boolean }[]
      elapsedSeconds: number
      remainingSeconds: number
    }
  | { type: 'timer'; elapsedSeconds: number; remainingSeconds: number }
  | { type: 'error'; code: string; retryable: boolean; message: string }
  | { type: 'session.ended'; reason: EndReason }
  | { type: 'pong' }

export type ClientMessage =
  | { type: 'session.start'; voiceMode: 'speech' | 'typed' }
  | { type: 'turn.final'; text: string; timing?: SpeechTiming }
  | { type: 'answer.text'; text: string }
  | { type: 'playback.finished'; turnId: string }
  | { type: 'question.repeat' }
  | { type: 'reply.retry' }
  | { type: 'session.pause' }
  | { type: 'session.resume' }
  | { type: 'session.end' }
  | { type: 'ping' }

export const MAX_ANSWER_CHARS = 4000

const SERVER_TYPES = new Set([
  'state', 'transcript.final', 'interviewer.text', 'interviewer.text_end', 'session.snapshot', 'timer', 'error',
  'session.ended', 'pong',
])

/** Parses one frame; anything that is not a known server message is ignored (returns null). */
export function parseServerMessage(data: unknown): ServerMessage | null {
  if (typeof data !== 'string') return null
  try {
    const value: unknown = JSON.parse(data)
    if (typeof value === 'object' && value !== null && SERVER_TYPES.has((value as { type?: unknown }).type as string)) {
      return value as ServerMessage
    }
  } catch {
    // not JSON: ignore
  }
  return null
}
