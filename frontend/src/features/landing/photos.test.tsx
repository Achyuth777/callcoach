import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Monogram } from './parts'
import { photo } from './photos'
import { Statement } from './Statement'

vi.mock('./photos', () => ({ photo: vi.fn() }))

describe('optional photos', () => {
  beforeEach(() => vi.mocked(photo).mockReset())

  it('shows an initial for an interviewer without a photo, and no empty photo strip', () => {
    const { container } = render(<><Monogram name="Priya" /><Statement /></>)
    expect(screen.getByText('P')).toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
  })

  it('shows the portrait instead of the initial once the file exists', () => {
    vi.mocked(photo).mockImplementation((name) => `/assets/${name}.webp`)
    const { container } = render(<Monogram name="Alex" />)
    expect(container.querySelector('img')).toHaveAttribute('src', '/assets/alex.webp')
    expect(screen.queryByText('A')).toBeNull()
  })

  it('shows the photo strip only when all three photos exist, each lazy and described', () => {
    vi.mocked(photo).mockImplementation((name) => (name === 'story-3' ? undefined : `/assets/${name}.webp`))
    const { rerender } = render(<Statement />)
    expect(screen.queryAllByRole('img')).toHaveLength(0)
    vi.mocked(photo).mockImplementation((name) => `/assets/${name}.webp`)
    rerender(<Statement key="all" />)
    const images = screen.getAllByRole('img')
    expect(images).toHaveLength(3)
    for (const image of images) {
      expect(image).toHaveAttribute('loading', 'lazy')
      expect(image).toHaveAccessibleName()
    }
  })
})
