import { act, fireEvent, render, screen } from '@testing-library/react'
import { useInView, useReducedMotion } from 'motion/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Faq } from './Faq'
import { PaceCard } from './FeatureCards'
import { MotionPause } from './MotionPause'
import { RollingNumber } from './RollingNumber'
import { StartLink } from './StartLink'
import { Ticker } from './Ticker'

vi.mock('motion/react', async (original) => ({ ...await original<typeof import('motion/react')>(), useReducedMotion: vi.fn(), useInView: vi.fn() }))

describe('moving parts', () => {
  beforeEach(() => vi.mocked(useReducedMotion).mockReturnValue(false))

  it('can all be paused with one button, and started again', () => {
    render(<MotionPause><p>Page</p></MotionPause>)
    fireEvent.click(screen.getByRole('button', { name: /^Pause/ }))
    fireEvent.click(screen.getByRole('button', { name: /^Play/ }))
    expect(screen.getByRole('button', { name: /^Pause/ })).toBeInTheDocument()
  })

  it('need no pause button with reduced motion, because nothing moves', () => {
    vi.mocked(useReducedMotion).mockReturnValue(true)
    render(<MotionPause><p>Page</p></MotionPause>)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('move the plan of an interview on until paused, and read it out once', () => {
    vi.useFakeTimers()
    vi.mocked(useInView).mockReturnValue(true)
    render(<MemoryRouter><MotionPause><PaceCard /></MotionPause></MemoryRouter>)
    // The first topic comes round again once the list has moved on.
    const shown = () => screen.getAllByText('00:00').length
    expect(shown()).toBe(1)
    act(() => { vi.advanceTimersByTime(1700) })
    const moved = shown()
    expect(moved).toBeGreaterThan(1)
    fireEvent.click(screen.getByRole('button', { name: /^Pause/ }))
    act(() => { vi.advanceTimersByTime(20_000) })
    expect(shown()).toBeLessThanOrEqual(moved)
    expect(screen.getAllByRole('listitem')).toHaveLength(5)
    vi.useRealTimers()
  })

  it('open one answer at a time, and keep closed ones away from the keyboard and screen readers', () => {
    render(<Faq />)
    const [first, second] = screen.getAllByRole('button')
    expect(first).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(second)
    expect(first).toHaveAttribute('aria-expanded', 'false')
    expect(document.getElementById(first.getAttribute('aria-controls')!)).toHaveAttribute('inert')
    expect(document.getElementById(second.getAttribute('aria-controls')!)).not.toHaveAttribute('inert')
  })

  it('says the content of an endless row once', () => {
    render(<Ticker><button type="button">Trade-offs</button></Ticker>)
    expect(screen.getAllByRole('button')).toHaveLength(1)
  })

  it('gives screen readers the plain number, and with reduced motion shows nothing else', () => {
    const { container, unmount } = render(<RollingNumber value="45" />)
    expect(screen.getByText('45')).toHaveClass('sr-only')
    expect(container.lastElementChild).toHaveAttribute('aria-hidden', 'true')
    unmount()
    vi.mocked(useReducedMotion).mockReturnValue(true)
    expect(render(<RollingNumber value="45" />).container.innerHTML).toBe('45')
  })

  it('names a button once, although its label is there twice', () => {
    render(<MemoryRouter><StartLink className="" /></MemoryRouter>)
    expect(screen.getByRole('link')).toHaveAccessibleName('Start Mock Interview')
  })
})
