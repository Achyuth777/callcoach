/** Timing of one spoken answer (contracts/realtime-protocol.md, `turn.final`). An estimate: see SpeechClock. */
export interface SpeechTiming {
  /** Mic open → first recognised words. */
  startDelayMs: number
  /** First → last recognised words. */
  speechMs: number
  /** Pauses of LONG_PAUSE_MS or more while answering; null when the silence setting ends the answer sooner. */
  longPauses: number | null
}

export const LONG_PAUSE_MS = 2000

const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length

/**
 * Times an answer from when the recognised text grows: browsers give no word timestamps. Results arrive a little
 * after the words, about equally late at the start and the end, so the delays mostly cancel out.
 */
export class SpeechClock {
  private readonly openedAt: number
  private readonly pausesMeasurable: boolean
  private readonly now: () => number
  private words = 0
  private firstAt: number | null = null
  private lastAt = 0
  private longPauses = 0
  private gapUnknown = false

  constructor(silenceMs: number, now: () => number = () => Date.now()) {
    this.now = now
    this.openedAt = now()
    this.pausesMeasurable = silenceMs > LONG_PAUSE_MS
  }

  /** The whole answer as recognised so far. Corrections that add no words don't count as speech. */
  heard(text: string): void {
    const words = countWords(text)
    if (words <= this.words) return
    this.words = words
    const now = this.now()
    if (this.firstAt === null) this.firstAt = now
    else if (!this.gapUnknown && now - this.lastAt >= LONG_PAUSE_MS) this.longPauses++
    this.lastAt = now
    this.gapUnknown = false
  }

  /** Recognition restarted: words may have been missed, so the current gap is not a pause. */
  interrupted(): void {
    this.gapUnknown = true
  }

  /** Null if nothing was heard. */
  timing(): SpeechTiming | null {
    if (this.firstAt === null) return null
    return {
      startDelayMs: Math.max(0, Math.round(this.firstAt - this.openedAt)),
      speechMs: Math.max(0, Math.round(this.lastAt - this.firstAt)),
      longPauses: this.pausesMeasurable ? this.longPauses : null,
    }
  }
}
