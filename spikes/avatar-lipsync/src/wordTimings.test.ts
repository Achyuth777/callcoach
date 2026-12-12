import { describe, expect, it } from 'vitest'
import { cleanWord, estimateDurationMs, estimateSchedule, wordAt } from './wordTimings'

describe('wordAt', () => {
  const text = 'Thanks, that helps. What did you learn?'
  it('uses charLength when the browser provides it', () => {
    expect(wordAt(text, 8, 4)).toBe('that')
  })
  it('reads up to the next space when charLength is missing or zero', () => {
    expect(wordAt(text, 0)).toBe('Thanks,')
    expect(wordAt(text, 20, 0)).toBe('What')
  })
  it('returns an empty string past the end', () => {
    expect(wordAt(text, 500)).toBe('')
  })
})

describe('cleanWord', () => {
  it('strips surrounding punctuation but keeps apostrophes', () => {
    expect(cleanWord('"learn?"')).toBe('learn')
    expect(cleanWord("didn't,")).toBe("didn't")
  })
})

describe('estimateDurationMs', () => {
  it('grows with word length, has a floor, and scales with rate', () => {
    expect(estimateDurationMs('a')).toBe(120)
    expect(estimateDurationMs('interview')).toBeGreaterThan(estimateDurationMs('team'))
    expect(estimateDurationMs('interview', 2)).toBeLessThan(estimateDurationMs('interview', 1))
  })
})

describe('estimateSchedule', () => {
  it('places words one after another with a longer pause after a sentence', () => {
    const s = estimateSchedule('Hi there. Why?')
    expect(s.words).toEqual(['Hi', 'there', 'Why'])
    expect(s.wtimes[0]).toBe(0)
    const gapAfterHi = s.wtimes[1] - (s.wtimes[0] + s.wdurations[0])
    const gapAfterThere = s.wtimes[2] - (s.wtimes[1] + s.wdurations[1])
    expect(gapAfterThere).toBeGreaterThan(gapAfterHi)
  })
})
