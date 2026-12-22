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

/** Safety net when a browser never reports the end of a playing utterance: generous estimate of its speaking time. */
const utteranceTimeoutMs = (text: string) => 5_000 + text.length * 120

/** Safety net when sentences are queued but the browser starts none of them. */
const QUEUE_STALL_MS = 10_000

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
  /** The turn's text so far, to find what a reconnect missed. */
  private received = ''
  private textEnded = false
  private turnStartedSpeaking = false
  /**
   * Utterances queued or playing, oldest first. Chrome can garbage-collect an utterance nobody references and then
   * never fires its `end`, so they are kept here until they settle. Events from utterances no longer in here
   * (cancelled or given up) are ignored.
   */
  private readonly active = new Set<SpeechSynthesisUtterance>()
  /** One timer for the whole queue: the playing utterance's limit, or the stall limit while none is playing. */
  private watchdog: ReturnType<typeof setTimeout> | undefined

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
    this.received += delta
    if (!this.speaking) return
    for (const sentence of this.buffer.push(delta)) this.say(sentence)
  }

  /** After a reconnect, the text so far of a turn still streaming: speaks only what has not arrived before. */
  catchUp(turnId: string, text: string): void {
    const continues = turnId === this.turnId && !this.textEnded && text.startsWith(this.received)
    if (!continues) this.startTurn(turnId)
    this.append(turnId, text.slice(this.received.length))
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
    this.setTurn(null)
    this.textEnded = false
    this.dropSpeech()
  }

  private startTurn(turnId: string): void {
    this.cancel()
    this.setTurn(turnId)
  }

  private setTurn(turnId: string | null): void {
    const wasBusy = this.turnId !== null
    this.turnId = turnId
    this.received = ''
    this.turnStartedSpeaking = false
    if (wasBusy !== (turnId !== null)) this.events.onBusyChange?.(turnId !== null)
  }

  private say(text: string): void {
    const synth = this.synth
    if (!synth) return
    const turnId = this.turnId as string
    const utterance = new SpeechSynthesisUtterance(text)
    if (this.voice) {
      utterance.voice = this.voice
      utterance.lang = this.voice.lang
    }
    let startedAt = 0
    const settle = () => {
      if (!this.active.delete(utterance)) return
      this.watch(this.active.size > 0 ? QUEUE_STALL_MS : null)
      this.finishIfDone()
    }
    utterance.onstart = () => {
      if (!this.active.has(utterance)) return
      startedAt = performance.now()
      // Sentences play in order: earlier ones are over, even if the browser never said so.
      for (const earlier of this.active) {
        if (earlier === utterance) break
        this.active.delete(earlier)
      }
      this.watch(utteranceTimeoutMs(text))
      this.events.onSentenceStart?.(turnId, text)
      if (this.turnStartedSpeaking) return
      this.turnStartedSpeaking = true
      this.events.onSpeechStart?.(turnId)
    }
    utterance.onboundary = (event) => {
      if (event.name !== 'word' || !this.active.has(utterance) || !this.events.onWord) return
      const word = text.slice(event.charIndex).match(/^\s*(\S+)/)?.[1]
      if (word) this.events.onWord({ turnId, word, elapsedMs: Math.round(performance.now() - (startedAt || performance.now())) })
    }
    utterance.onend = settle
    utterance.onerror = (event) => {
      if (this.active.has(utterance) && !CANCEL_ERRORS.has(event.error)) {
        this.fail(event.error === 'not-allowed' ? 'blocked' : 'error')
        return
      }
      settle()
    }
    if (this.active.size === 0) this.watch(QUEUE_STALL_MS)
    this.active.add(utterance)
    synth.speak(utterance)
    // Chrome can leave the queue paused (e.g. after the tab was hidden); resume() is harmless otherwise.
    synth.resume()
  }

  /** Restarts the watchdog (null stops it). When it fires, the browser's speech is stuck: the turn goes on as text. */
  private watch(ms: number | null): void {
    clearTimeout(this.watchdog)
    this.watchdog = ms === null ? undefined : setTimeout(() => this.silenceCurrentTurn(), ms)
  }

  private fail(failure: VoiceFailure): void {
    this.failure = failure
    this.events.onFailure(failure)
    this.silenceCurrentTurn()
  }

  /** Drops queued speech but keeps the turn, so it still completes (as text) when its end arrives. */
  private silenceCurrentTurn(): void {
    this.dropSpeech()
    this.finishIfDone()
  }

  private dropSpeech(): void {
    this.watch(null)
    this.active.clear() // before cancel(), which fires error events for what was queued
    this.buffer = new SentenceBuffer()
    this.synth?.cancel()
  }

  private finishIfDone(): void {
    if (this.turnId === null || !this.textEnded || this.active.size > 0) return
    const turnId = this.turnId
    this.setTurn(null)
    this.textEnded = false
    this.events.onTurnSpoken(turnId)
  }
}
