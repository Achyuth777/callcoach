import { beforeEach, describe, expect, it } from 'vitest'
import { SpeechClock } from './speechClock'

describe('SpeechClock', () => {
  let now: number
  let clock: SpeechClock

  beforeEach(() => {
    now = 1000
    clock = new SpeechClock(2500, () => now)
  })

  const hearAt = (ms: number, text: string) => {
    now = 1000 + ms
    clock.heard(text)
  }

  it('times the answer from its first to its last words', () => {
    hearAt(800, 'I')
    hearAt(1500, 'I built a')
    hearAt(3000, 'I built a queue')
    expect(clock.timing()).toEqual({ startDelayMs: 800, speechMs: 2200, longPauses: 0 })
  })

  it('counts pauses of two seconds or more, but not the wait before answering', () => {
    hearAt(9000, 'Well')
    hearAt(10_999, 'Well I')
    hearAt(12_999, 'Well I think')
    expect(clock.timing()?.longPauses).toBe(1)
  })

  it('ignores corrections and punctuation that add no words', () => {
    hearAt(500, 'i built a cue')
    hearAt(2900, 'I built a queue.')
    expect(clock.timing()).toEqual({ startDelayMs: 500, speechMs: 0, longPauses: 0 })
  })

  it('does not count a gap while recognition was restarting', () => {
    hearAt(500, 'First')
    clock.interrupted()
    hearAt(4000, 'First second')
    hearAt(6100, 'First second third')
    expect(clock.timing()?.longPauses).toBe(1)
  })

  it('says pauses are not measured when silence ends the answer sooner', () => {
    const quick = new SpeechClock(1500, () => now)
    quick.heard('Hello')
    expect(quick.timing()?.longPauses).toBeNull()
  })

  it('has no timing when nothing was heard', () => {
    clock.heard('')
    expect(clock.timing()).toBeNull()
  })
})
