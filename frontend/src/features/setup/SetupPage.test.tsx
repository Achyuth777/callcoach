import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeBackend } from '../../test/fakeBackend'
import { SetupPage } from './SetupPage'

const options = {
  types: [{ value: 'TECHNICAL', label: 'Technical' }],
  seniorities: [{ value: 'MID', label: 'Mid level' }],
  difficulties: [{ value: 'STANDARD', label: 'Standard' }],
  durationsMinutes: [10, 20, 30],
  personas: [{ key: 'priya', name: 'Priya', style: 'Warm', description: 'Friendly.' }],
  targetRoleMaxLength: 100,
}
const usage = { interviewsToday: 0, dailyInterviewLimit: 1, llmQuotaAvailable: true, resetsAt: '2026-12-22T08:00:00Z' }

function open(guest: boolean) {
  fakeBackend({
    'GET /api/v1/interview-options': () => Response.json(options),
    'GET /api/v1/me/usage': () => Response.json(usage),
  })
  render(<MemoryRouter><SetupPage guest={guest} /></MemoryRouter>)
  return screen.findByRole('radio', { name: '10 min' })
}

afterEach(() => vi.unstubAllGlobals())

describe('SetupPage for a demo guest', () => {
  it('locks the duration to 10 minutes and says why', async () => {
    expect(await open(true)).toBeChecked()
    expect(screen.queryByRole('radio', { name: '20 min' })).not.toBeInTheDocument()
    expect(screen.getByText(/Demo interviews are 10 minutes/)).toBeInTheDocument()
  })

  it('offers every duration to account holders', async () => {
    expect(await open(false)).not.toBeChecked()
    expect(screen.getByRole('radio', { name: '20 min' })).toBeChecked()
  })
})
