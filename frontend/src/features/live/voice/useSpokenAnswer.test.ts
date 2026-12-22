import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeRecognition } from '../../../test/fakeSpeech'
import { useSpokenAnswer } from './useSpokenAnswer'

describe('useSpokenAnswer', () => {
  const onAnswer = vi.fn()
  beforeEach(() => FakeRecognition.install())
  afterEach(() => vi.unstubAllGlobals())

  const open = () =>
    renderHook(({ active, turn, silenceMs }) => useSpokenAnswer(active, turn, silenceMs, onAnswer), {
      initialProps: { active: true, turn: '0' as string | null, silenceMs: 1500 },
    })
  const yourTurn = { active: true, turn: '0', silenceMs: 1500 }

  it('forgets the caption when the turn ends, so the next turn does not start with the old answer', () => {
    const { result, rerender } = open()
    act(() => FakeRecognition.latest().hear('I led the project'))
    expect(result.current.caption).toBe('I led the project')

    rerender({ ...yourTurn, active: false, turn: null })
    expect(result.current.caption).toBe('')
    rerender(yourTurn) // the same question again: a repeat
    expect(result.current.caption).toBe('')
  })

  it('keeps what was said while the connection is away, and goes on from there', () => {
    const { result, rerender } = open()
    act(() => FakeRecognition.latest().hear('I led the project'))
    rerender({ ...yourTurn, active: false })
    expect(result.current.listening).toBe(false)
    expect(result.current.caption).toBe('I led the project')

    rerender(yourTurn)
    act(() => FakeRecognition.latest().hear('and shipped it'))
    act(() => result.current.finish())
    expect(onAnswer).toHaveBeenLastCalledWith('I led the project and shipped it', expect.anything())
  })

  it('keeps what was said when the pause setting changes', () => {
    const { result, rerender } = open()
    act(() => FakeRecognition.latest().hear('I led the project'))
    rerender({ ...yourTurn, silenceMs: 3000 })
    expect(result.current.listening).toBe(true)
    expect(result.current.caption).toBe('I led the project')
  })

  it('hands over one answer per turn, even if the connection drops right after it', () => {
    const { result, rerender } = open()
    act(() => FakeRecognition.latest().hear('My answer'))
    act(() => result.current.finish())
    rerender({ ...yourTurn, active: false })
    rerender(yourTurn)
    expect(result.current.listening).toBe(false)
    expect(result.current.caption).toBe('My answer')
    expect(result.current.draft).toBe('')
  })

  it('forgets "nothing heard" when the turn ends', () => {
    const { result, rerender } = open()
    act(() => result.current.finish())
    expect(result.current.nothingHeard).toBe(true)

    rerender({ ...yourTurn, active: false, turn: null })
    expect(result.current.nothingHeard).toBe(false)
  })
})
