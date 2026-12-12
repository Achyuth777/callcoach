import { describe, expect, it } from 'vitest'
import { median, ResponseTimer } from './responseTiming'

function clock() {
  let now = 0
  return { now: () => now, set: (t: number) => void (now = t) }
}

describe('ResponseTimer', () => {
  it('splits the wait between answer and spoken reply into stages', () => {
    const c = clock()
    const timer = new ResponseTimer(c.now)
    timer.answerSent({ endedBy: 'done', detectMs: 0, recognitionMs: 250 })
    c.set(50)
    timer.confirmed()
    c.set(950)
    timer.firstText()
    c.set(1200)
    expect(timer.voiceStarted()).toEqual({
      endedBy: 'done', detectMs: 0, recognitionMs: 250, serverMs: 50, replyMs: 900, voiceMs: 250, totalMs: 1450,
    })
    expect(timer.voiceStarted()).toBeNull()
  })

  it('without a voice the timing ends at the first words', () => {
    const c = clock()
    const timer = new ResponseTimer(c.now)
    timer.answerSent({ endedBy: 'typed', detectMs: 0, recognitionMs: 0 })
    c.set(30)
    timer.confirmed()
    c.set(800)
    timer.firstText()
    c.set(5000)
    expect(timer.textOnly()).toMatchObject({ voiceMs: null, totalMs: 800 })
  })

  it('ignores stages out of order and resets', () => {
    const timer = new ResponseTimer(() => 0)
    timer.firstText()
    expect(timer.voiceStarted()).toBeNull()
    timer.answerSent({ endedBy: 'typed', detectMs: 0, recognitionMs: 0 })
    timer.confirmed()
    timer.reset()
    timer.firstText()
    expect(timer.textOnly()).toBeNull()
  })
})

describe('median', () => {
  it('handles odd, even and empty lists', () => {
    expect(median([3, 1, 2])).toBe(2)
    expect(median([1, 2, 3, 10])).toBe(3)
    expect(median([])).toBeNull()
  })
})
