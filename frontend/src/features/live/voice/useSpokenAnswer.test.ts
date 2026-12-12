import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeRecognition } from '../../../test/fakeSpeech'
import { useSpokenAnswer } from './useSpokenAnswer'

describe('useSpokenAnswer', () => {
  const onAnswer = vi.fn()
  beforeEach(() => FakeRecognition.install())
  afterEach(() => vi.unstubAllGlobals())

  const open = () =>
    renderHook(({ active }) => useSpokenAnswer(active, 1500, onAnswer), { initialProps: { active: true } })

  it('forgets the caption when the turn ends, so the next turn does not start with the old answer', () => {
    const { result, rerender } = open()
    act(() => FakeRecognition.latest().hear('I led the project'))
    expect(result.current.caption).toBe('I led the project')

    rerender({ active: false })
    expect(result.current.caption).toBe('')
    rerender({ active: true })
    expect(result.current.caption).toBe('')
  })

  it('forgets "nothing heard" when the turn ends', () => {
    const { result, rerender } = open()
    act(() => result.current.finish())
    expect(result.current.nothingHeard).toBe(true)

    rerender({ active: false })
    expect(result.current.nothingHeard).toBe(false)
  })
})
