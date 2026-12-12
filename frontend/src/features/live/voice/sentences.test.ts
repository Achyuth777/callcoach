import { describe, expect, it } from 'vitest'
import { MAX_PIECE_CHARS, SentenceBuffer } from './sentences'

describe('SentenceBuffer', () => {
  it('hands out sentences as soon as they are complete', () => {
    const buffer = new SentenceBuffer()
    expect(buffer.push('Hello, I am Al')).toEqual([])
    expect(buffer.push('ex. Tell me about ')).toEqual(['Hello, I am Alex.'])
    expect(buffer.push('a project? Take your time.')).toEqual(['Tell me about a project?'])
    expect(buffer.flush()).toEqual(['Take your time.'])
    expect(buffer.flush()).toEqual([])
  })

  it('keeps abbreviations and decimals inside the sentence', () => {
    const buffer = new SentenceBuffer()
    expect(buffer.push('Think of tools, e.g. queues. Version 2.5 was ')).toEqual(['Think of tools, e.g. queues.'])
    expect(buffer.flush()).toEqual(['Version 2.5 was'])
  })

  it('breaks on new lines and closing quotes', () => {
    const buffer = new SentenceBuffer()
    expect(buffer.push('First line\nHe said "Why?" Then ')).toEqual(['First line', 'He said "Why?"'])
  })

  it('splits a long run without a sentence end so the voice never gets more than the limit', () => {
    const buffer = new SentenceBuffer()
    const long = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ')
    const pieces = [...buffer.push(long), ...buffer.flush()]
    expect(pieces.length).toBeGreaterThan(1)
    expect(pieces.every((p) => p.length <= MAX_PIECE_CHARS)).toBe(true)
    expect(pieces.join(' ')).toBe(long)
  })
})
