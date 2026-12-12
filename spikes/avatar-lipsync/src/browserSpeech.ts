import type { TalkingHead } from '@met4citizen/talkinghead'
import { cleanWord, estimateDurationMs, estimateSchedule, wordAt } from './wordTimings'

/** How long to wait for the first boundary event before switching to estimated timings. */
const BOUNDARY_WAIT_MS = 400

export interface SpeakStats {
  startDelayMs: number | null
  boundaryEvents: number
  usedEstimate: boolean
  durationMs: number
}

/**
 * Speaks text with the browser's speechSynthesis and drives TalkingHead word lip sync from
 * `boundary` events (no audio is given to TalkingHead). Falls back to an estimated schedule
 * when the voice sends no boundary events. Returns a cancel function.
 */
export async function speakWithLipSync(
  head: TalkingHead,
  text: string,
  voice: SpeechSynthesisVoice | null,
  onDone: (stats: SpeakStats) => void,
): Promise<() => void> {
  await head.streamStart({ lipsyncType: 'words', lipsyncLang: 'en', waitForAudioChunks: false })
  const u = new SpeechSynthesisUtterance(text)
  if (voice) u.voice = voice
  const clicked = performance.now()
  let started = 0
  let firstWordAt: number | null = null
  let boundaries = 0
  let estimated = false
  let fallbackTimer: number | undefined

  u.onstart = () => {
    started = performance.now()
    fallbackTimer = window.setTimeout(() => {
      if (boundaries > 0) return
      estimated = true
      // We are BOUNDARY_WAIT_MS into the speech: drop words already past and shift the rest.
      const s = estimateSchedule(text, u.rate)
      const keep = s.wtimes.map((t, i) => (t >= BOUNDARY_WAIT_MS ? i : -1)).filter((i) => i >= 0)
      if (keep.length) {
        head.streamAudio({
          words: keep.map((i) => s.words[i]),
          wtimes: keep.map((i) => s.wtimes[i] - BOUNDARY_WAIT_MS),
          wdurations: keep.map((i) => s.wdurations[i]),
        })
      }
    }, BOUNDARY_WAIT_MS)
  }
  u.onboundary = (e) => {
    if (e.name !== 'word' || estimated) return
    const word = cleanWord(wordAt(text, e.charIndex, e.charLength))
    if (!word) return
    boundaries++
    const now = performance.now()
    firstWordAt ??= now
    head.streamAudio({ words: [word], wtimes: [Math.round(now - firstWordAt)], wdurations: [estimateDurationMs(word, u.rate)] })
  }
  const finish = () => {
    clearTimeout(fallbackTimer)
    window.setTimeout(() => head.streamStop(), 300)
    onDone({
      startDelayMs: started ? Math.round(started - clicked) : null,
      boundaryEvents: boundaries,
      usedEstimate: estimated,
      durationMs: Math.round(performance.now() - (started || clicked)),
    })
  }
  u.onend = finish
  u.onerror = finish

  speechSynthesis.cancel()
  speechSynthesis.speak(u)
  return () => {
    speechSynthesis.cancel()
    head.streamStop()
  }
}

interface RecognitionResultLike {
  isFinal: boolean
  0: { transcript: string }
}
interface RecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: { resultIndex: number; results: ArrayLike<RecognitionResultLike> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
}
type RecognitionCtor = new () => RecognitionLike

export function recognitionSupported(): boolean {
  return recognitionCtor() !== null
}

function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/**
 * Listens with the browser's SpeechRecognition. For each final result, reports the time since the
 * last interim result, a proxy for "candidate stopped talking → final transcript" latency.
 */
export function listen(
  onInterim: (text: string) => void,
  onFinal: (text: string, latencyMs: number | null) => void,
  onError: (message: string) => void,
  onEnd: () => void,
): { stop: () => void } | null {
  const Ctor = recognitionCtor()
  if (!Ctor) return null
  const r = new Ctor()
  r.lang = 'en-US'
  r.continuous = true
  r.interimResults = true
  let lastInterimAt: number | null = null
  r.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const result = e.results[i]
      if (result.isFinal) {
        onFinal(result[0].transcript, lastInterimAt === null ? null : Math.round(performance.now() - lastInterimAt))
        lastInterimAt = null
      } else {
        lastInterimAt = performance.now()
        onInterim(result[0].transcript)
      }
    }
  }
  r.onerror = (e) => onError(e.error)
  r.onend = onEnd
  r.start()
  return { stop: () => r.stop() }
}
