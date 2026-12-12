import type { SpeechTiming } from './voice/speechClock'

/** How the candidate's answer ended. */
export type AnswerEnd = 'silence' | 'done' | 'typed'

/**
 * Time from the end of one answer to the interviewer starting to reply, split by stage (latency budget,
 * ARCHITECTURE.md §3.2). Measured in this browser; it shows where time goes, it is not a benchmark.
 */
export interface TurnTiming {
  endedBy: AnswerEnd
  /** Pause the silence timer waited for (0 for "I'm done" and typed answers). */
  detectMs: number
  /** Waiting for the browser's final recognition result. */
  recognitionMs: number
  /** Answer sent → server confirmed it (transcript.final). */
  serverMs: number
  /** Confirmed → first words of the reply arrived (mostly the LLM). */
  replyMs: number
  /** First words → the voice started speaking; null when replies are not spoken. */
  voiceMs: number | null
  totalMs: number
}

export interface AnswerInfo {
  endedBy: AnswerEnd
  detectMs: number
  recognitionMs: number
  /** Spoken answers only; for the delivery estimates in the report. */
  speech?: SpeechTiming | null
}

type Stage =
  | { at: 'idle' }
  | { at: 'sent'; info: AnswerInfo; sent: number }
  | { at: 'confirmed'; info: AnswerInfo; sent: number; confirmed: number }
  | { at: 'replying'; info: AnswerInfo; sent: number; confirmed: number; firstText: number }

/** Follows one answer at a time through the stages; anything out of order resets it. */
export class ResponseTimer {
  private stage: Stage = { at: 'idle' }
  private readonly now: () => number

  constructor(now: () => number = () => performance.now()) {
    this.now = now
  }

  answerSent(info: AnswerInfo): void {
    this.stage = { at: 'sent', info, sent: this.now() }
  }

  confirmed(): void {
    if (this.stage.at === 'sent') this.stage = { ...this.stage, at: 'confirmed', confirmed: this.now() }
  }

  firstText(): void {
    if (this.stage.at === 'confirmed') this.stage = { ...this.stage, at: 'replying', firstText: this.now() }
  }

  /** The voice started: the timing is complete. */
  voiceStarted(): TurnTiming | null {
    return this.complete(true)
  }

  /** Replies are not spoken: the timing ends when the first words appear. */
  textOnly(): TurnTiming | null {
    return this.complete(false)
  }

  reset(): void {
    this.stage = { at: 'idle' }
  }

  private complete(spoken: boolean): TurnTiming | null {
    const stage = this.stage
    if (stage.at !== 'replying') return null
    this.stage = { at: 'idle' }
    const end = spoken ? this.now() : stage.firstText
    const { info } = stage
    return {
      endedBy: info.endedBy,
      detectMs: Math.round(info.detectMs),
      recognitionMs: Math.round(info.recognitionMs),
      serverMs: Math.round(stage.confirmed - stage.sent),
      replyMs: Math.round(stage.firstText - stage.confirmed),
      voiceMs: spoken ? Math.round(end - stage.firstText) : null,
      totalMs: Math.round(info.detectMs + info.recognitionMs + (end - stage.sent)),
    }
  }
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2)
}
