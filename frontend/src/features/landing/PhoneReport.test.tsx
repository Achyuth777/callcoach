import { render, screen } from '@testing-library/react'
import { useInView, useReducedMotion } from 'motion/react'
import { describe, expect, it, vi } from 'vitest'
import { Anywhere } from './Anywhere'
import { PhoneReport } from './PhoneReport'

vi.mock('motion/react', async (original) => ({ ...await original<typeof import('motion/react')>(), useReducedMotion: vi.fn(), useInView: vi.fn() }))

describe('phone and globe sections', () => {
  it('says that interviews need a computer, and offers no app to download', () => {
    const { container } = render(<PhoneReport />)
    expect(container).toHaveTextContent('Interviews need a computer.')
    expect(container).not.toHaveTextContent(/download|app store|google play/i)
    expect(screen.getByRole('img')).toHaveAccessibleName(/^Example of a report on a phone/)
  })

  it('turns the Earth only while it is on screen and not with reduced motion', () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue()
    vi.mocked(useInView).mockReturnValue(true)
    vi.mocked(useReducedMotion).mockReturnValue(true)
    const { unmount } = render(<Anywhere />)
    expect(play).not.toHaveBeenCalled()
    unmount()
    vi.mocked(useReducedMotion).mockReturnValue(false)
    render(<Anywhere />)
    expect(play).toHaveBeenCalledOnce()
    expect(screen.getByRole('img', { name: /Earth/ })).toBeInTheDocument()
  })

  it('gives facts about the product, never numbers of users', () => {
    const { container } = render(<Anywhere />)
    expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual(['interview types', 'interviewers', 'the longest interview'])
    expect(container).not.toHaveTextContent(/users|countries|trusted/i)
  })
})
