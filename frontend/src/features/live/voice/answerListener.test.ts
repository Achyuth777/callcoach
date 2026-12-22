import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeRecognition } from '../../../test/fakeSpeech'
import { AnswerListener, recognitionCtor, type ListenFailure } from './answerListener'

describe('AnswerListener', () => {
  let infos: unknown[]
  let answers: string[]
  let captions: string[]
  let failures: ListenFailure[]
  let nothingHeard: number
  let listener: AnswerListener

  beforeEach(() => {
    vi.useFakeTimers()
    FakeRecognition.install()
    answers = []
    infos = []
    captions = []
    failures = []
    nothingHeard = 0
    listener = new AnswerListener(recognitionCtor(), {
      onCaption: (t) => captions.push(t),
      onAnswer: (t, info) => {
        answers.push(t)
        infos.push(info)
      },
      onNothingHeard: () => nothingHeard++,
      onFailure: (f) => failures.push(f),
    }, { silenceMs: 1500 })
  })

  afterEach(() => {
    listener.stop()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('shows captions and ends the answer after a silence', () => {
    listener.start()
    const r = FakeRecognition.latest()
    expect(r.continuous && r.interimResults).toBe(true)
    r.hear('I built')
    vi.advanceTimersByTime(1000)
    r.hear('I built a queue', true)
    r.hear('with retries')
    expect(captions.at(-1)).toBe('I built a queue with retries')
    vi.advanceTimersByTime(1499)
    expect(answers).toEqual([])
    vi.advanceTimersByTime(1)
    expect(answers).toEqual(['I built a queue with retries'])
    expect(infos).toEqual([{
      endedBy: 'silence', detectMs: 1500, recognitionMs: 0,
      speech: { startDelayMs: 0, speechMs: 1000, longPauses: null },
    }])
  })

  it('a long pause before saying anything does not end the turn', () => {
    listener.start()
    vi.advanceTimersByTime(30_000)
    expect(answers).toEqual([])
  })

  it('"I\'m done" hands over the answer at once, including words not yet final', () => {
    listener.start()
    FakeRecognition.latest().hear('Event sourcing')
    listener.finish()
    expect(answers).toEqual(['Event sourcing'])
    expect(infos).toEqual([{
      endedBy: 'done', detectMs: 0, recognitionMs: 0,
      speech: { startDelayMs: 0, speechMs: 0, longPauses: null },
    }])
  })

  it('"I\'m done" with nothing heard keeps listening', () => {
    listener.start()
    listener.finish()
    vi.advanceTimersByTime(1000)
    expect(nothingHeard).toBe(1)
    expect(answers).toEqual([])
    expect(FakeRecognition.latest().running).toBe(true)
  })

  it('restarts when the browser stops mid-answer and keeps what was heard', () => {
    listener.start()
    FakeRecognition.latest().hear('First part', true)
    FakeRecognition.latest().endSession()
    expect(FakeRecognition.instances).toHaveLength(2)
    FakeRecognition.latest().hear('second part')
    vi.advanceTimersByTime(1500)
    expect(answers).toEqual(['First part second part'])
  })

  it('goes on with an answer from before an interruption, without a timing for it', () => {
    listener.start('First part')
    expect(captions).toEqual(['First part'])
    vi.advanceTimersByTime(10_000) // time to find the thread again
    expect(answers).toEqual([])
    FakeRecognition.latest().hear('second part')
    vi.advanceTimersByTime(1500)
    expect(answers).toEqual(['First part second part'])
    expect(infos).toEqual([expect.objectContaining({ speech: null })])
  })

  it('a refused mic is reported and does not restart', () => {
    listener.start()
    FakeRecognition.latest().fail('not-allowed')
    expect(failures).toEqual(['denied'])
    expect(FakeRecognition.instances).toHaveLength(1)
  })

  it('gives up after restarting in a tight loop', () => {
    listener.start()
    for (let i = 0; i < 6; i++) FakeRecognition.latest().endSession()
    expect(failures).toEqual(['error'])
  })

  it('stop closes the mic without an answer', () => {
    listener.start()
    FakeRecognition.latest().hear('half an answer')
    listener.stop()
    vi.advanceTimersByTime(5000)
    expect(answers).toEqual([])
    expect(FakeRecognition.latest().running).toBe(false)
  })

  it('without recognition it reports unsupported', () => {
    vi.unstubAllGlobals()
    const none = new AnswerListener(null, { onCaption() {}, onAnswer() {}, onNothingHeard() {}, onFailure: (f) => failures.push(f) })
    expect(none.supported).toBe(false)
    none.start()
    expect(failures).toEqual(['unsupported'])
  })
})
