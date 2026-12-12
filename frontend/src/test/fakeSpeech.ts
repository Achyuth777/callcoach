import { vi } from 'vitest'

/** Stand-in for SpeechSynthesisUtterance: the test fires its events through FakeSpeechSynthesis. */
export class FakeUtterance {
  text: string
  voice: SpeechSynthesisVoice | null = null
  lang = ''
  onstart: (() => void) | null = null
  onend: (() => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  onboundary: ((event: { name: string; charIndex: number }) => void) | null = null

  constructor(text: string) {
    this.text = text
  }
}

export const fakeVoice = (name: string, lang = 'en-US', isDefault = false) =>
  ({ name, lang, voiceURI: `uri:${name}`, default: isDefault, localService: true }) as SpeechSynthesisVoice

/** A speechSynthesis the test drives: utterances queue up; `finishNext()` plays the oldest to its end. */
export class FakeSpeechSynthesis extends EventTarget {
  queue: FakeUtterance[] = []
  spoken: string[] = []
  voices: SpeechSynthesisVoice[] = []

  speak(utterance: FakeUtterance) {
    this.queue.push(utterance)
    this.spoken.push(utterance.text)
  }

  cancel() {
    const dropped = this.queue
    this.queue = []
    for (const u of dropped) u.onerror?.({ error: 'interrupted' })
  }

  resume() {}

  getVoices() {
    return this.voices
  }

  /** The oldest utterance starts playing and stays in the queue until `endCurrent()`. */
  startNext() {
    if (!this.queue[0]) throw new Error('nothing is being spoken')
    this.queue[0].onstart?.()
  }

  endCurrent() {
    const u = this.queue.shift()
    if (!u) throw new Error('nothing is being spoken')
    u.onend?.()
  }

  finishNext() {
    const u = this.queue.shift()
    if (!u) throw new Error('nothing is being spoken')
    u.onstart?.()
    u.onend?.()
    return u
  }

  failNext(error: string) {
    const u = this.queue.shift()
    if (!u) throw new Error('nothing is being spoken')
    u.onerror?.({ error })
  }

  /** Installs this fake as window.speechSynthesis (call vi.unstubAllGlobals() after). */
  install() {
    vi.stubGlobal('speechSynthesis', this)
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    return this
  }
}

/** A SpeechRecognition the test drives: `hear()` sends results, `endSession()` ends it like the browser does. */
export class FakeRecognition {
  static instances: FakeRecognition[] = []
  lang = ''
  continuous = false
  interimResults = false
  running = false
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  private results: { isFinal: boolean; 0: { transcript: string } }[] = []

  constructor() {
    FakeRecognition.instances.push(this)
  }

  start() {
    this.running = true
  }

  /** Like Chrome: stop() turns pending interim results final, then ends. */
  stop() {
    if (!this.running) return
    if (this.results.some((r) => !r.isFinal)) {
      this.results = this.results.map((r) => ({ ...r, isFinal: true }))
      this.onresult?.({ results: this.results })
    }
    this.endSession()
  }

  abort() {
    this.running = false
  }

  /** The browser heard `text`: replaces the pending interim result, or adds a final one. */
  hear(text: string, isFinal = false) {
    this.results = this.results.filter((r) => r.isFinal)
    this.results.push({ isFinal, 0: { transcript: text } })
    this.onresult?.({ results: [...this.results] })
  }

  fail(error: string) {
    this.onerror?.({ error })
    this.endSession()
  }

  endSession() {
    this.running = false
    this.onend?.()
  }

  static latest(): FakeRecognition {
    return FakeRecognition.instances[FakeRecognition.instances.length - 1]
  }

  static install() {
    FakeRecognition.instances = []
    vi.stubGlobal('SpeechRecognition', FakeRecognition)
  }
}
