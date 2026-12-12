import { SentenceBuffer } from './sentences'

/** Why the voice stopped: no speech in this browser, blocked until the user clicks, or a voice error. */
export type VoiceFailure = 'unsupported' | 'blocked' | 'error'

export interface WordEvent {
  turnId: string
  word: string
  /** Milliseconds since this sentence started playing. */
  elapsedMs: number
}

export interface InterviewerVoiceEvents {
  /** The turn has been spoken in full (or shown as text only): the client sends playback.finished. */
  onTurnSpoken(turnId: string): void
  onFailure(failure: VoiceFailure): void
  /** A word started (from `boundary` events). Phase 6 drives lip sync with these. */
  onWord?(event: WordEvent): void
  /** A sentence (one utterance) started playing. The avatar starts the mouth from it. */
  onSentenceStart?(turnId: string, text: string): void
  /** The voice started speaking a turn (its first sentence began playing). */
  onSpeechStart?(turnId: string): void
  /** A turn started or stopped being delivered. The mic stays closed while busy (no echo). */
  onBusyChange?(busy: boolean): void
}

/** Safety net when a browser never reports the end of an utterance: generous estimate of its speaking time. */
const utteranceTimeoutMs = (text: string) => 5_000 + text.length * 120

/** Errors caused by our own cancel(), not by the voice. */
const CANCEL_ERRORS = new Set(['interrupted', 'canceled'])

/**
 * Speaks interviewer turns with the browser's speechSynthesis, sentence by sentence as the text streams in.
 * Reports when a turn has been spoken so the server can open the candidate's turn. When speech is off, missing
 * or fails, turns are reported as spoken at once and the interview goes on with captions (FR-28).
 */
export class InterviewerVoice {
  private readonly synth: SpeechSynthesis | null
  private readonly events: InterviewerVoiceEvents
  private voice: SpeechSynthesisVoice | null = null
  private enabled = true
  private failure: VoiceFailure | null = null

  private turnId: string | null = null
  private buffer = new SentenceBuffer()
  private textEnded = false
  private pending = 0
  private turnStartedSpeaking = false
  /** Increased on every cancel, so events from cancelled utterances are ignored. */
  private generation = 0

  constructor(synth: SpeechSynthesis | null, events: InterviewerVoiceEvents) {
    this.synth = synth && typeof SpeechSynthesisUtterance !== 'undefined' ? synth : null
    this.events = events
    if (!this.synth) this.failure = 'unsupported'
  }

  /** Why speech is unavailable, if it is. */
  get failureReason(): VoiceFailure | null {
    return this.failure
  }

  /** True while it will actually speak turns. */
  get speaking(): boolean {
    return this.enabled && this.failure === null
  }

  setVoice(voice: SpeechSynthesisVoice | null): void {
    this.voice = voice
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled
    if (!this.speaking) this.silenceCurrentTurn()
  }

  /** After the user clicks "Turn voice on": clears a blocked or failed state (a click unblocks speech). */
  retry(): void {
    if (this.synth) this.failure = null
  }

  /** Streamed text of an interviewer turn. A turn that already ended and starts again is a repeat. */
  append(turnId: string, delta: string): void {
    if (turnId !== this.turnId || this.textEnded) this.startTurn(turnId)
    if (!this.speaking) return
    for (const sentence of this.buffer.push(delta)) this.say(sentence)
  }

  /** The turn's text is complete; it counts as spoken once the queued sentences have played. */
  end(turnId: string): void {
    if (turnId !== this.turnId) this.startTurn(turnId)
    this.textEnded = true
    if (this.speaking) for (const sentence of this.buffer.flush()) this.say(sentence)
    this.finishIfDone()
  }

  /** Speaks a whole turn again, e.g. the current question after rejoining (contract: attach in SPEAKING). */
  speakWhole(turnId: string, text: string): void {
    this.startTurn(turnId)
    this.append(turnId, text)
    this.end(turnId)
  }

  /** Stops speaking without reporting the turn as spoken (pause, end, leaving the page). */
  cancel(): void {
    this.generation++
    this.setTurn(null)
    this.buffer = new SentenceBuffer()
    this.textEnded = false
    this.pending = 0
    this.synth?.cancel()
  }

  private startTurn(turnId: string): void {
    this.cancel()
    this.setTurn(turnId)
  }

  private setTurn(turnId: string | null): void {
    const wasBusy = this.turnId !== null
    this.turnId = turnId
    this.turnStartedSpeaking = false
    if (wasBusy !== (turnId !== null)) this.events.onBusyChange?.(turnId !== null)
  }

  private say(text: string): void {
    const synth = this.synth
    if (!synth) return
    const generation = this.generation
    const turnId = this.turnId as string
    const utterance = new SpeechSynthesisUtterance(text)
    if (this.voice) {
      utterance.voice = this.voice
      utterance.lang = this.voice.lang
    }
    let startedAt = 0
    let settled = false
    const settle = () => {
      if (settled) return
      settled = true
      clearTimeout(timeout)
      if (generation !== this.generation) return
      this.pending--
      this.finishIfDone()
    }
    const timeout = setTimeout(settle, utteranceTimeoutMs(text))
    utterance.onstart = () => {
      startedAt = performance.now()
      if (generation !== this.generation) return
      this.events.onSentenceStart?.(turnId, text)
      if (this.turnStartedSpeaking) return
      this.turnStartedSpeaking = true
      this.events.onSpeechStart?.(turnId)
    }
    utterance.onboundary = (event) => {
      if (event.name !== 'word' || generation !== this.generation || !this.events.onWord) return
      const word = text.slice(event.charIndex).match(/^\s*(\S+)/)?.[1]
      if (word) this.events.onWord({ turnId, word, elapsedMs: Math.round(performance.now() - (startedAt || performance.now())) })
    }
    utterance.onend = settle
    utterance.onerror = (event) => {
      if (generation === this.generation && !CANCEL_ERRORS.has(event.error)) {
        this.fail(event.error === 'not-allowed' ? 'blocked' : 'error')
        return
      }
      settle()
    }
    this.pending++
    synth.speak(utterance)
    // Chrome can leave the queue paused (e.g. after the tab was hidden); resume() is harmless otherwise.
    synth.resume()
  }

  private fail(failure: VoiceFailure): void {
    this.failure = failure
    this.events.onFailure(failure)
    this.silenceCurrentTurn()
  }

  /** Drops queued speech but keeps the turn, so it still completes (as text) when its end arrives. */
  private silenceCurrentTurn(): void {
    this.generation++
    this.pending = 0
    this.buffer = new SentenceBuffer()
    this.synth?.cancel()
    this.finishIfDone()
  }

  private finishIfDone(): void {
    if (this.turnId === null || !this.textEnded || this.pending > 0) return
    const turnId = this.turnId
    this.setTurn(null)
    this.textEnded = false
    this.events.onTurnSpoken(turnId)
  }
}
