import { describe, expect, it } from 'vitest'
import { estimateSchedule, LipSyncTrack, visemesForWord } from './lipSync'

describe('visemesForWord', () => {
  it('maps spelling to mouth shapes, merging repeats and skipping silent letters', () => {
    expect(visemesForWord('interview')).toEqual(['I', 'nn', 'DD', 'E', 'RR', 'FF', 'I', 'E', 'U'])
    expect(visemesForWord('the')).toEqual(['TH', 'E'])
    expect(visemesForWord('make')).toEqual(['PP', 'aa', 'kk'])
    expect(visemesForWord('Shop!')).toEqual(['CH', 'O', 'PP'])
    expect(visemesForWord('book')).toEqual(['PP', 'U', 'kk'])
  })

  it('opens the mouth once for numbers and symbols, nothing for blanks', () => {
    expect(visemesForWord('42')).toEqual(['aa'])
    expect(visemesForWord('  ')).toEqual([])
  })
})

describe('estimateSchedule', () => {
  it('spaces words by length, with a longer pause after a sentence', () => {
    const words = estimateSchedule('Hi there. Tell me.')
    expect(words.map((w) => w.word)).toEqual(['Hi', 'there', 'Tell', 'me'])
    const gap = (i: number) => words[i + 1].startMs - (words[i].startMs + words[i].durationMs)
    expect(gap(1)).toBeGreaterThan(gap(0))
    expect(words[1].durationMs).toBeGreaterThan(words[0].durationMs)
  })
})

describe('LipSyncTrack', () => {
  it('samples the shape at a time, silent outside words', () => {
    const track = new LipSyncTrack()
    track.addWord('map', 1000, 400)
    expect(track.sample(999)).toEqual({ viseme: 'sil', weight: 0 })
    expect(track.sample(1010).viseme).toBe('PP')
    const mid = track.sample(1200)
    expect(mid.viseme).toBe('aa')
    expect(mid.weight).toBeGreaterThan(0.9)
    expect(track.sample(1399).viseme).toBe('PP')
    expect(track.sample(1400).viseme).toBe('sil')
  })

  it('prunes what has played', () => {
    const track = new LipSyncTrack()
    track.addWord('one', 0, 300)
    track.addWord('two', 400, 300)
    track.prune(350)
    expect(track.sample(100).viseme).toBe('sil')
    expect(track.sample(450).viseme).not.toBe('sil')
    track.clear()
    expect(track.size).toBe(0)
  })
})
