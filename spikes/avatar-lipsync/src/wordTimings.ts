/**
 * Word timings for TalkingHead word-based lip sync when the voice is the browser's speechSynthesis.
 * speechSynthesis gives no audio stream, only `boundary` events (character index of each word start),
 * so durations are estimated, and a full estimated schedule is used when a voice sends no events.
 */

export interface WordBatch {
  words: string[]
  wtimes: number[]
  wdurations: number[]
}

const MS_PER_CHAR = 65
const MIN_WORD_MS = 120
const WORD_GAP_MS = 40
const SENTENCE_PAUSE_MS = 300

/** The word starting at charIndex. Uses charLength when the browser reports it (not all do). */
export function wordAt(text: string, charIndex: number, charLength?: number): string {
  if (charIndex >= text.length) return ''
  if (charLength && charLength > 0) return text.slice(charIndex, charIndex + charLength).trim()
  const match = text.slice(charIndex).match(/^\s*(\S+)/)
  return match ? match[1] : ''
}

/** Removes surrounding punctuation; keeps inner apostrophes ("didn't"). */
export function cleanWord(word: string): string {
  return word.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '')
}

export function estimateDurationMs(word: string, rate = 1): number {
  return Math.max(MIN_WORD_MS, Math.round((cleanWord(word).length * MS_PER_CHAR) / rate))
}

/** Fallback when no boundary events arrive: schedule every word from an estimated speaking rate. */
export function estimateSchedule(text: string, rate = 1): WordBatch {
  const out: WordBatch = { words: [], wtimes: [], wdurations: [] }
  let t = 0
  for (const raw of text.split(/\s+/).filter(Boolean)) {
    const word = cleanWord(raw)
    if (!word) continue
    const d = estimateDurationMs(word, rate)
    out.words.push(word)
    out.wtimes.push(t)
    out.wdurations.push(d)
    t += d + (/[.!?]$/.test(raw) ? SENTENCE_PAUSE_MS : WORD_GAP_MS) / rate
  }
  return out
}
