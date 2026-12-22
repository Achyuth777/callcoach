import type { AnswerInfo } from '../responseTiming'
import { SpeechClock } from './speechClock'

/** The part of the Web Speech API's SpeechRecognition this app uses (Chrome and Edge; not Firefox). */
export interface RecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: RecognitionResultEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

export interface RecognitionResultEvent {
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>
}

export type RecognitionCtor = new () => RecognitionLike

/** Why listening stopped for good: no recognition in this browser, mic refused, no mic, or a service error. */
export type ListenFailure = 'unsupported' | 'denied' | 'no-mic' | 'error'

export interface AnswerListenerEvents {
  /** Everything heard so far in this answer, final and interim (live captions). */
  onCaption(text: string): void
  /** The answer is complete (silence or "I'm done"); the page sends it as `turn.final`. */
  onAnswer(text: string, info: AnswerInfo): void
  /** "I'm done" with nothing heard: keep listening and ask again. */
  onNothingHeard(): void
  onFailure(failure: ListenFailure): void
  /** The mic opened or closed. */
  onListeningChange?(listening: boolean): void
}

export interface AnswerListenerOptions {
  /** Silence after the last heard words that ends the answer (FR-21: default 1.5 s). */
  silenceMs: number
  lang?: string
}

export const DEFAULT_SILENCE_MS = 1500
/** How long "I'm done" waits for the browser to turn the last words into a final result. */
const FINAL_RESULT_WAIT_MS = 800
/** Chrome ends recognition on its own (no speech for a while, ~1 min sessions): restart, but not in a tight loop. */
const MAX_QUICK_RESTARTS = 5
const QUICK_RESTART_MS = 1000

export function recognitionCtor(): RecognitionCtor | null {
  const w = globalThis as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

const FAILURES: Record<string, ListenFailure> = {
  'not-allowed': 'denied',
  'service-not-allowed': 'denied',
  'audio-capture': 'no-mic',
  network: 'error',
  'language-not-supported': 'error',
}

const join = (...parts: string[]) => parts.join(' ').replace(/\s+/g, ' ').trim()

/**
 * Listens for one spoken answer at a time with the browser's SpeechRecognition. The answer ends after a silence
 * once something has been said (a long pause before speaking never ends it: the candidate may be thinking), or
 * when the candidate clicks "I'm done". Recognition restarts by itself when the browser stops it mid-answer.
 */
export class AnswerListener {
  private readonly ctor: RecognitionCtor | null
  private readonly events: AnswerListenerEvents
  private readonly options: Required<AnswerListenerOptions>
  private recognition: RecognitionLike | null = null
  private active = false
  private finishing = false
  /** Text from earlier recognition sessions of this answer (after a restart). */
  private committed = ''
  /** The answer began before an interruption, so its timing is not known. */
  private continued = false
  private sessionFinal = ''
  private sessionInterim = ''
  private silenceTimer: ReturnType<typeof setTimeout> | undefined
  private finishTimer: ReturnType<typeof setTimeout> | undefined
  private restarts: number[] = []
  private endedBy: 'silence' | 'done' = 'done'
  private finishStartedAt = 0
  private clock: SpeechClock | null = null

  constructor(ctor: RecognitionCtor | null, events: AnswerListenerEvents, options: Partial<AnswerListenerOptions> = {}) {
    this.ctor = ctor
    this.events = events
    this.options = { silenceMs: options.silenceMs ?? DEFAULT_SILENCE_MS, lang: options.lang ?? 'en-US' }
  }

  get supported(): boolean {
    return this.ctor !== null
  }

  /** Opens the mic for a new answer, or to go on with one: `heard` is what was said before an interruption. */
  start(heard = ''): void {
    if (!this.ctor) {
      this.events.onFailure('unsupported')
      return
    }
    this.stop()
    this.active = true
    this.committed = heard
    this.continued = heard !== ''
    this.restarts = []
    this.clock = new SpeechClock(this.options.silenceMs)
    this.events.onCaption(heard)
    this.events.onListeningChange?.(true)
    this.begin()
  }

  /** "I'm done" (or the silence timer): waits briefly for the last words to become final, then hands over the answer. */
  finish(endedBy: 'silence' | 'done' = 'done'): void {
    if (!this.active || this.finishing) return
    this.finishing = true
    this.endedBy = endedBy
    this.finishStartedAt = Date.now()
    clearTimeout(this.silenceTimer)
    // Set the fallback before stop(): a browser may end synchronously, and complete() must then clear it.
    this.finishTimer = setTimeout(() => this.complete(), FINAL_RESULT_WAIT_MS)
    this.recognition?.stop()
  }

  /** Closes the mic without an answer (pause, end, interviewer speaking, leaving the page). */
  stop(): void {
    if (this.active) this.events.onListeningChange?.(false)
    this.active = false
    this.finishing = false
    clearTimeout(this.silenceTimer)
    clearTimeout(this.finishTimer)
    const recognition = this.recognition
    this.recognition = null
    if (recognition) {
      recognition.onresult = recognition.onerror = recognition.onend = null
      recognition.abort()
    }
    this.sessionFinal = this.sessionInterim = ''
  }

  private get text(): string {
    return join(this.committed, this.sessionFinal, this.sessionInterim)
  }

  private begin(): void {
    const recognition = new (this.ctor as RecognitionCtor)()
    recognition.lang = this.options.lang
    recognition.continuous = true
    recognition.interimResults = true
    this.sessionFinal = this.sessionInterim = ''
    recognition.onresult = (event) => this.onResult(event)
    recognition.onerror = (event) => this.onError(event.error)
    recognition.onend = () => this.onEnd()
    this.recognition = recognition
    try {
      recognition.start()
    } catch {
      this.fail('error')
    }
  }

  private onResult(event: RecognitionResultEvent): void {
    // `results` holds the whole session so far: rebuild from it rather than appending.
    const finals: string[] = []
    const interims: string[] = []
    for (let i = 0; i < event.results.length; i++) {
      const result = event.results[i]
      ;(result.isFinal ? finals : interims).push(result[0].transcript)
    }
    this.sessionFinal = join(...finals)
    this.sessionInterim = join(...interims)
    this.events.onCaption(this.text)
    if (this.finishing) return // late results only finalise words said before the silence
    this.clock?.heard(this.text)
    clearTimeout(this.silenceTimer)
    if (this.text) this.silenceTimer = setTimeout(() => this.finish('silence'), this.options.silenceMs)
  }

  private onError(error: string): void {
    const failure = FAILURES[error]
    if (failure) this.fail(failure)
    // 'no-speech' and 'aborted' are followed by onend, which restarts or completes.
  }

  private onEnd(): void {
    if (!this.active) return
    // Keep what this session heard; interim words count, the browser may not have finalised them.
    this.committed = join(this.committed, this.sessionFinal, this.sessionInterim)
    this.sessionFinal = this.sessionInterim = ''
    this.recognition = null
    if (this.finishing) {
      clearTimeout(this.finishTimer)
      this.complete()
      return
    }
    const now = Date.now()
    this.restarts = [...this.restarts.filter((t) => now - t < QUICK_RESTART_MS * MAX_QUICK_RESTARTS), now]
    if (this.restarts.length > MAX_QUICK_RESTARTS) {
      this.fail('error')
      return
    }
    this.clock?.interrupted()
    this.begin()
  }

  private complete(): void {
    if (!this.active) return
    const text = this.text
    const info: AnswerInfo = {
      endedBy: this.endedBy,
      detectMs: this.endedBy === 'silence' ? this.options.silenceMs : 0,
      recognitionMs: Date.now() - this.finishStartedAt,
      speech: this.continued ? null : (this.clock?.timing() ?? null),
    }
    this.stop()
    if (text) {
      this.events.onAnswer(text, info)
    } else {
      this.start()
      this.events.onNothingHeard()
    }
  }

  private fail(failure: ListenFailure): void {
    this.stop()
    this.events.onFailure(failure)
  }
}
