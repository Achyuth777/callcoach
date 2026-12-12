import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Anywhere } from './Anywhere'
import { PhoneReport } from './PhoneReport'

describe('phone and globe sections', () => {
  it('says that interviews need a computer, and offers no app to download', () => {
    const { container } = render(<PhoneReport />)
    expect(container).toHaveTextContent('Interviews need a computer.')
    expect(container).not.toHaveTextContent(/download|app store|google play/i)
    expect(screen.getByRole('img')).toHaveAccessibleName(/^Example of a report on a phone/)
  })

  it('gives facts about the product, never numbers of users', () => {
    const { container } = render(<Anywhere />)
    expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual(['interview types', 'interviewers', 'the longest interview'])
    expect(container).not.toHaveTextContent(/users|countries|trusted/i)
  })
})
