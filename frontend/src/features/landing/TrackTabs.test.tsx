import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TRACKS } from './content'
import { TrackTabs } from './TrackTabs'

const tab = (name: string) => screen.getByRole('tab', { name })
const panel = () => screen.getByRole('tabpanel')

describe('TrackTabs', () => {
  it('offers the four interview types, starting with the first', () => {
    render(<TrackTabs />)
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Technical', 'System design', 'Behavioural', 'HR'])
    expect(tab('Technical')).toHaveAttribute('aria-selected', 'true')
    expect(panel()).toHaveAccessibleName('Technical')
  })

  it('shows the question and the whole rubric of the chosen type', () => {
    render(<TrackTabs />)
    for (const track of TRACKS) {
      fireEvent.click(tab(track.name))
      expect(panel()).toHaveAccessibleName(track.name)
      expect(panel()).toHaveTextContent(track.question)
      for (const criterion of track.rubric) expect(panel()).toHaveTextContent(criterion)
    }
  })

  it('moves between tabs with the arrow, Home and End keys, with one tab stop', () => {
    render(<TrackTabs />)
    tab('Technical').focus()
    fireEvent.keyDown(tab('Technical'), { key: 'ArrowLeft' })
    expect(tab('HR')).toHaveFocus()
    expect(tab('HR')).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(tab('HR'), { key: 'ArrowRight' })
    expect(tab('Technical')).toHaveFocus()
    fireEvent.keyDown(tab('Technical'), { key: 'End' })
    expect(tab('HR')).toHaveFocus()
    fireEvent.keyDown(tab('HR'), { key: 'Home' })
    expect(tab('Technical')).toHaveFocus()
    expect(screen.getAllByRole('tab').filter((t) => t.tabIndex === 0)).toHaveLength(1)
  })
})
