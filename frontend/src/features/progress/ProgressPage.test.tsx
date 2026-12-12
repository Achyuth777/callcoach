import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeBackend, problem } from '../../test/fakeBackend'
import type { Progress, ScoredInterview } from './progressApi'
import { ProgressPage } from './ProgressPage'

const fit = { key: 'motivation_fit', label: 'Motivation and fit', description: 'Why this role.' }
const aware = { key: 'self_awareness', label: 'Self-awareness', description: 'Knows own limits.' }

const scored = (id: string, day: number, overallScore: number, scores: Record<string, number>,
  seniority: ScoredInterview['seniority'] = 'MID'): ScoredInterview =>
  ({ interviewId: id, endedAt: `2026-12-0${day}T12:00:00Z`, targetRole: 'Product manager', seniority, overallScore, scores })

const progress: Progress = {
  type: 'HR',
  criteria: [fit, aware],
  interviews: [scored('a', 1, 2.5, { motivation_fit: 3, self_awareness: 2 }), scored('b', 4, 3, { motivation_fit: 4 })],
  focusAreas: [{ criterion: aware, averageScore: 2, interviews: 2 }, { criterion: fit, averageScore: 3.5, interviews: 2 }],
}

function open(path: string, routes: Parameters<typeof fakeBackend>[0]) {
  fakeBackend(routes)
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path="/progress" element={<ProgressPage />} /></Routes>
    </MemoryRouter>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('ProgressPage', () => {
  it('shows the trend, the focus areas and a point per interview that opens its report', async () => {
    open('/progress', { 'GET /api/v1/progress': () => Response.json(progress) })

    const overall = (await screen.findByRole('heading', { name: 'Overall score' })).closest('section')!
    expect(overall).toHaveTextContent('2.5 → to 3.0 over 2 interviews')
    const points = within(screen.getByRole('figure', { name: 'Overall score over time' })).getAllByRole('link')
    expect(points.map((p) => p.getAttribute('href'))).toEqual(['/interviews/a/report', '/interviews/b/report'])
    expect(points[0]).toHaveAccessibleName(/2\.5 out of 5\. Product manager, mid-level/)
    const focus = screen.getByRole('heading', { name: 'Focus areas' }).closest('section')!
    expect(within(focus).getAllByRole('listitem')[0]).toHaveTextContent('Self-awareness')
    expect(focus).toHaveTextContent('over your last 2 interviews')
    expect(screen.getByLabelText('Interview type')).toHaveValue('HR')
    expect(overall).not.toHaveTextContent('different levels')
  })

  it('shows a value on keyboard focus', async () => {
    open('/progress', { 'GET /api/v1/progress': () => Response.json(progress) })
    const chart = await screen.findByRole('figure', { name: 'Overall score over time' })
    const point = within(chart).getAllByRole('link')[1]
    expect(within(chart).queryByText('3.0')).not.toBeInTheDocument()
    fireEvent.focus(point)
    expect(within(chart).getByText('3.0')).toBeInTheDocument()
    fireEvent.blur(point)
    expect(within(chart).queryByText('3.0')).not.toBeInTheDocument()
  })

  it('lists every score in the table and marks a missing one', async () => {
    open('/progress', { 'GET /api/v1/progress': () => Response.json(progress) })
    fireEvent.click(await screen.findByText('All scores as a table'))
    const newest = screen.getAllByRole('row')[1]
    expect(within(newest).getAllByRole('cell').map((c) => c.textContent)).toEqual(['mid-level', '3.0', '4', '–'])
  })

  it('warns when the levels differ', async () => {
    const mixed = { ...progress, interviews: [progress.interviews[0], scored('b', 4, 3, {}, 'SENIOR')] }
    open('/progress', { 'GET /api/v1/progress': () => Response.json(mixed) })
    expect(await screen.findByText(/different levels \(mid-level, senior\)/)).toBeInTheDocument()
  })

  it('loads another type, and says when it has no scores yet', async () => {
    open('/progress', {
      'GET /api/v1/progress': () => Response.json(progress),
      'GET /api/v1/progress?type=TECHNICAL': () =>
        Response.json({ ...progress, type: 'TECHNICAL', interviews: [], focusAreas: [] }),
    })
    await screen.findByRole('heading', { name: 'Focus areas' })
    fireEvent.change(screen.getByLabelText('Interview type'), { target: { value: 'TECHNICAL' } })
    expect(await screen.findByText('No scored Technical interviews yet.')).toBeInTheDocument()
  })

  it('does not call one interview a trend', async () => {
    open('/progress', { 'GET /api/v1/progress': () => Response.json({ ...progress, interviews: [progress.interviews[0]] }) })
    expect(await screen.findByText(/One more interview of this type starts a trend/)).toBeInTheDocument()
  })

  it('offers to try again when loading fails', async () => {
    open('/progress', { 'GET /api/v1/progress': () => problem(500, 'Error', 'Broken.') })
    expect(await screen.findByRole('alert')).toHaveTextContent('Broken.')
  })
})
