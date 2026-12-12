import type { Viseme } from './avatarDriver'

/**
 * Lip sync from words, not audio: speechSynthesis gives no audio stream, only word `boundary` events
 * (ARCHITECTURE.md §3.2). Each word becomes a few mouth shapes spread over its estimated duration.
 * The spelling-to-viseme rules are rough on purpose: at conversation speed the mouth only needs to open and
 * close plausibly, not to be phonetically right.
 */

const DIGRAPHS: [string, Viseme[]][] = [
  ['tch', ['CH']],
  ['th', ['TH']],
  ['ch', ['CH']],
  ['sh', ['CH']],
  ['ph', ['FF']],
  ['ck', ['kk']],
  ['ng', ['nn']],
  ['qu', ['kk', 'U']],
  ['ee', ['I']],
  ['ea', ['I']],
  ['oo', ['U']],
  ['ou', ['aa', 'U']],
  ['ow', ['aa', 'U']],
  ['ai', ['E']],
  ['ay', ['E']],
  ['oi', ['O', 'I']],
  ['wh', ['U']],
]

const LETTERS: Record<string, Viseme> = {
  a: 'aa',
  e: 'E',
  i: 'I',
  o: 'O',
  u: 'U',
  y: 'I',
  b: 'PP',
  m: 'PP',
  p: 'PP',
  f: 'FF',
  v: 'FF',
  d: 'DD',
  t: 'DD',
  c: 'kk',
  g: 'kk',
  k: 'kk',
  q: 'kk',
  j: 'CH',
  s: 'SS',
  x: 'SS',
  z: 'SS',
  l: 'nn',
  n: 'nn',
  r: 'RR',
  w: 'U',
}

const VOWELS = new Set<Viseme>(['aa', 'E', 'I', 'O', 'U'])

/** Mouth shapes for one word; repeated shapes are merged. Silent letters (h, final e) are skipped. */
export function visemesForWord(word: string): Viseme[] {
  const letters = word.toLowerCase().replace(/[^a-z]/g, '')
  // A final e is silent in longer words ("make"), not in short ones ("the", "me", "she").
  const text = letters.length > 3 ? letters.replace(/([^aeiou])e$/, '$1') : letters
  const out: Viseme[] = []
  let i = 0
  while (i < text.length) {
    const digraph = DIGRAPHS.find(([spelling]) => text.startsWith(spelling, i))
    const shapes = digraph ? digraph[1] : LETTERS[text[i]] ? [LETTERS[text[i]]] : []
    for (const shape of shapes) if (out[out.length - 1] !== shape) out.push(shape)
    i += digraph ? digraph[0].length : 1
  }
  // Digits and symbols ("5", "%") have no letters: open the mouth once so the avatar is not silent.
  return out.length ? out : word.trim() ? ['aa'] : []
}

/** Removes surrounding punctuation; keeps inner apostrophes ("didn't"). */
export function cleanWord(word: string): string {
  return word.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '')
}

const MS_PER_CHAR = 65
const MIN_WORD_MS = 120
const WORD_GAP_MS = 40
const SENTENCE_PAUSE_MS = 300

export function estimateDurationMs(word: string, rate = 1): number {
  return Math.max(MIN_WORD_MS, Math.round((cleanWord(word).length * MS_PER_CHAR) / rate))
}

export interface TimedWord {
  word: string
  startMs: number
  durationMs: number
}

/** When a voice sends no boundary events: every word scheduled from an estimated speaking rate. */
export function estimateSchedule(text: string, rate = 1): TimedWord[] {
  const out: TimedWord[] = []
  let t = 0
  for (const raw of text.split(/\s+/).filter(Boolean)) {
    const word = cleanWord(raw)
    if (!word) continue
    const durationMs = estimateDurationMs(word, rate)
    out.push({ word, startMs: t, durationMs })
    t += durationMs + (/[.!?]$/.test(raw) ? SENTENCE_PAUSE_MS : WORD_GAP_MS) / rate
  }
  return out
}

interface Segment {
  start: number
  end: number
  viseme: Viseme
}

export interface MouthSample {
  viseme: Viseme
  /** How open/strong the shape is, 0–1. */
  weight: number
}

const SILENT: MouthSample = { viseme: 'sil', weight: 0 }

/** A timeline of mouth shapes the avatar samples every frame. Times are on one clock (e.g. performance.now()). */
export class LipSyncTrack {
  private segments: Segment[] = []

  /** Adds a word; vowels get more of the word's time than consonants. */
  addWord(word: string, startMs: number, durationMs: number): void {
    const shapes = visemesForWord(word)
    if (!shapes.length) return
    const weights = shapes.map((v) => (VOWELS.has(v) ? 1.5 : 1))
    const total = weights.reduce((a, b) => a + b, 0)
    let t = startMs
    shapes.forEach((viseme, i) => {
      const length = (durationMs * weights[i]) / total
      this.segments.push({ start: t, end: t + length, viseme })
      t += length
    })
  }

  /** The mouth at time `t`: the shape there, strongest in the middle of its segment. */
  sample(t: number): MouthSample {
    const segment = this.segments.find((s) => s.start <= t && t < s.end)
    if (!segment) return SILENT
    const progress = (t - segment.start) / (segment.end - segment.start)
    return {
      viseme: segment.viseme,
      weight: 0.6 + 0.4 * Math.sin(Math.PI * progress),
    }
  }

  /** Drops what has been played, so the track stays small. */
  prune(before: number): void {
    this.segments = this.segments.filter((s) => s.end > before)
  }

  clear(): void {
    this.segments = []
  }

  get size(): number {
    return this.segments.length
  }
}
