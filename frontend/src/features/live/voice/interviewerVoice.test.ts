import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeSpeechSynthesis, fakeVoice } from '../../../test/fakeSpeech'
import { InterviewerVoice, type VoiceFailure } from './interviewerVoice'

describe('InterviewerVoice', () => {
  let synth: FakeSpeechSynthesis
  let spoken: string[]
  let failures: VoiceFailure[]
  let voice: InterviewerVoice

  beforeEach(() => {
    synth = new FakeSpeechSynthesis().install()
    spoken = []
    failures = []
    voice = new InterviewerVoice(synth as unknown as SpeechSynthesis, {
      onTurnSpoken: (turnId) => spoken.push(turnId),
      onFailure: (f) => failures.push(f),
    })
  })

  afterEach(() => vi.unstubAllGlobals())

  it('speaks each sentence while the reply streams and reports the turn once the last one has played', () => {
    voice.append('0', 'Hello, I am Alex. Tell me')
    expect(synth.spoken).toEqual(['Hello, I am Alex.'])
    voice.append('0', ' about a project.')
    voice.end('0')
    expect(synth.spoken).toEqual(['Hello, I am Alex.', 'Tell me about a project.'])
    synth.finishNext()
    expect(spoken).toEqual([])
    synth.finishNext()
    expect(spoken).toEqual(['0'])
  })

  it('uses the chosen voice', () => {
    const david = fakeVoice('David', 'en-GB')
    voice.setVoice(david)
    voice.speakWhole('0', 'Hi.')
    expect(synth.queue[0].voice).toBe(david)
    expect(synth.queue[0].lang).toBe('en-GB')
  })

  it('a repeated turn is spoken again and reported again', () => {
    voice.speakWhole('2', 'Why?')
    synth.finishNext()
    voice.append('2', 'Why?')
    voice.end('2')
    synth.finishNext()
    expect(synth.spoken).toEqual(['Why?', 'Why?'])
    expect(spoken).toEqual(['2', '2'])
  })

  it('cancel stops speaking without reporting the turn', () => {
    voice.append('0', 'One. Two. ')
    voice.cancel()
    expect(synth.queue).toEqual([])
    voice.end('1')
    expect(spoken).toEqual(['1'])
  })

  it('when the browser blocks speech, the turn completes as text and later turns are not spoken', () => {
    voice.append('0', 'Hello there. And')
    synth.failNext('not-allowed')
    expect(failures).toEqual(['blocked'])
    voice.end('0')
    expect(spoken).toEqual(['0'])
    voice.speakWhole('1', 'Next question.')
    expect(synth.spoken).toEqual(['Hello there.'])
    expect(spoken).toEqual(['0', '1'])

    voice.retry()
    voice.speakWhole('2', 'Third.')
    expect(synth.spoken).toEqual(['Hello there.', 'Third.'])
  })

  it('turning the voice off mid-turn finishes the turn as text', () => {
    voice.append('0', 'Hello. ')
    voice.setEnabled(false)
    voice.end('0')
    expect(spoken).toEqual(['0'])
  })

  it('gives up on an utterance that never ends', () => {
    vi.useFakeTimers()
    try {
      voice.speakWhole('0', 'Hi.')
      vi.advanceTimersByTime(60_000)
      expect(spoken).toEqual(['0'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('without speechSynthesis every turn completes as text', () => {
    vi.unstubAllGlobals()
    const silent = new InterviewerVoice(null, { onTurnSpoken: (t) => spoken.push(t), onFailure: () => {} })
    expect(silent.failureReason).toBe('unsupported')
    silent.speakWhole('0', 'Hello.')
    expect(spoken).toEqual(['0'])
  })

  it('reports once per turn when the voice starts speaking', () => {
    const starts: string[] = []
    const timed = new InterviewerVoice(synth as unknown as SpeechSynthesis, {
      onTurnSpoken: () => {},
      onFailure: () => {},
      onSpeechStart: (turnId) => starts.push(turnId),
    })
    timed.speakWhole('3', 'One. Two.')
    synth.finishNext()
    synth.finishNext()
    expect(starts).toEqual(['3'])
  })

  it('reports each sentence as it starts playing', () => {
    const sentences: string[] = []
    const withSentences = new InterviewerVoice(synth as unknown as SpeechSynthesis, {
      onTurnSpoken: () => {},
      onFailure: () => {},
      onSentenceStart: (_turnId, text) => sentences.push(text),
    })
    withSentences.speakWhole('4', 'One. Two.')
    synth.finishNext()
    synth.finishNext()
    expect(sentences).toEqual(['One.', 'Two.'])
  })

  it('reports word starts for lip sync', () => {
    const words: string[] = []
    const withWords = new InterviewerVoice(synth as unknown as SpeechSynthesis, {
      onTurnSpoken: () => {},
      onFailure: () => {},
      onWord: (e) => words.push(e.word),
    })
    withWords.speakWhole('0', 'Tell me more.')
    const u = synth.queue[0]
    u.onstart?.()
    u.onboundary?.({ name: 'word', charIndex: 0 })
    u.onboundary?.({ name: 'word', charIndex: 5 })
    expect(words).toEqual(['Tell', 'me'])
  })
})
