import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resetCsrf } from '../../api/client'
import { csrfRoute, fakeBackend, noContent, problem } from '../../test/fakeBackend'
import { HistoryPage } from '../history/HistoryPage'
import { SetupPage } from '../setup/SetupPage'
import { InterviewPage } from './InterviewPage'
import type { Interview, InterviewOptions, InterviewSummary, Usage } from './interviewsApi'

const options: InterviewOptions = {
  types: [
    { value: 'TECHNICAL', label: 'Technical' },
    { value: 'HR', label: 'HR' },
  ],
  seniorities: [
    { value: 'JUNIOR', label: 'Junior' },
    { value: 'MID', label: 'Mid' },
  ],
  difficulties: [
    { value: 'STANDARD', label: 'Standard' },
    { value: 'CHALLENGING', label: 'Challenging' },
  ],
  durationsMinutes: [10, 20, 30, 45],
  targetRoleMaxLength: 80,
  personas: [
    { key: 'alex', name: 'Alex', style: 'friendly', description: 'Warm.', voiceHints: [], avatarKey: 'alex' },
    { key: 'priya', name: 'Priya', style: 'demanding', description: 'Direct.', voiceHints: [], avatarKey: 'priya' },
  ],
}

const usage = (used: number): Usage => ({ day: '2026-12-09', interviewsToday: used, dailyInterviewLimit: 3, resetsAt: '2026-12-10T08:00:00Z', llmQuotaAvailable: true })

const interview: Interview = {
  id: 'i1',
  type: 'HR',
  targetRole: 'Product manager',
  seniority: 'SENIOR',
  difficulty: 'CHALLENGING',
  durationMinutes: 10,
  persona: options.personas[1],
  status: 'CREATED',
  createdAt: '2026-12-09T10:00:00Z',
  startedAt: null,
  endedAt: null,
}

const summary = (id: string, type: InterviewSummary['type'], role: string): InterviewSummary => ({
  id, type, targetRole: role, seniority: 'MID', durationMinutes: 20, personaName: 'Alex', status: 'CREATED',
  createdAt: '2026-12-09T10:00:00Z', overallScore: null,
})

const page = (items: InterviewSummary[]) => ({ items, page: 0, size: 10, totalItems: items.length, totalPages: items.length ? 1 : 0 })

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/interviews" element={<HistoryPage />} />
        <Route path="/interviews/new" element={<SetupPage />} />
        <Route path="/interviews/:id" element={<InterviewPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

function type(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } })
}

afterEach(() => {
  vi.unstubAllGlobals()
  resetCsrf()
})

describe('SetupPage', () => {
  it('creates the chosen interview and opens it', async () => {
    const bodies: unknown[] = []
    fakeBackend({
      'GET /api/v1/interview-options': () => Response.json(options),
      'GET /api/v1/me/usage': () => Response.json(usage(1)),
      'GET /api/v1/auth/csrf': csrfRoute,
      'POST /api/v1/interviews': (init) => {
        bodies.push(JSON.parse(String(init.body)))
        return Response.json(interview, { status: 201 })
      },
      'GET /api/v1/interviews/i1': () => Response.json(interview),
      'GET /api/v1/interviews/i1/transcript': () => Response.json([]),
    })
    renderAt('/interviews/new')

    const form = await screen.findByRole('form', { name: 'New interview' })
    expect(within(form).getByRole('note')).toHaveTextContent('2 of 3 interviews left today.')
    fireEvent.click(within(form).getByLabelText('HR'))
    type(within(form).getByLabelText('Target role'), '  Product manager ')
    fireEvent.change(within(form).getByLabelText('Seniority'), { target: { value: 'JUNIOR' } })
    fireEvent.click(within(form).getByLabelText('Challenging'))
    fireEvent.click(within(form).getByLabelText('10 min'))
    fireEvent.click(within(form).getByLabelText(/Priya/))
    fireEvent.click(within(form).getByRole('button', { name: 'Create interview' }))

    expect(await screen.findByRole('heading', { name: 'HR interview' })).toBeInTheDocument()
    expect(bodies).toEqual([{ type: 'HR', targetRole: 'Product manager', seniority: 'JUNIOR', difficulty: 'CHALLENGING', durationMinutes: 10, personaKey: 'priya' }])
  })

  it('shows field errors from the server next to the field', async () => {
    fakeBackend({
      'GET /api/v1/interview-options': () => Response.json(options),
      'GET /api/v1/me/usage': () => Response.json(usage(0)),
      'GET /api/v1/auth/csrf': csrfRoute,
      'POST /api/v1/interviews': () =>
        problem(400, 'Invalid request', 'Request validation failed.', { errors: [{ field: 'targetRole', message: 'must not be blank' }] }),
    })
    renderAt('/interviews/new')

    fireEvent.click(await screen.findByRole('button', { name: 'Create interview' }))

    expect(await screen.findByText('must not be blank')).toBeInTheDocument()
    expect(screen.getByLabelText('Target role')).toHaveAttribute('aria-invalid', 'true')
  })

  it('blocks creating when today’s interviews are used up', async () => {
    fakeBackend({
      'GET /api/v1/interview-options': () => Response.json(options),
      'GET /api/v1/me/usage': () => Response.json(usage(3)),
    })
    renderAt('/interviews/new')

    expect(await screen.findByRole('note')).toHaveTextContent('You have used all 3 interviews for today.')
    expect(screen.getByRole('button', { name: 'Create interview' })).toBeDisabled()
  })

  it('warns when the shared AI quota is used up, but still lets you prepare an interview', async () => {
    fakeBackend({
      'GET /api/v1/interview-options': () => Response.json(options),
      'GET /api/v1/me/usage': () => Response.json({ ...usage(1), llmQuotaAvailable: false }),
    })
    renderAt('/interviews/new')

    expect(await screen.findByText(/free AI quota, which all users share, is used up/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create interview' })).toBeEnabled()
  })
})

describe('HistoryPage', () => {
  it('lists interviews and filters by type through the URL', async () => {
    const requested: string[] = []
    fakeBackend({
      'GET /api/v1/interviews?page=0&size=10': (_init, url) => {
        requested.push(url)
        return Response.json(page([summary('a', 'TECHNICAL', 'Backend engineer'), summary('b', 'HR', 'Designer')]))
      },
      'GET /api/v1/interviews?page=0&size=10&type=HR': (_init, url) => {
        requested.push(url)
        return Response.json(page([summary('b', 'HR', 'Designer')]))
      },
    })
    renderAt('/interviews')

    const list = await screen.findByRole('list', { name: 'Interviews' })
    expect(within(list).getAllByRole('link')).toHaveLength(2)
    expect(within(list).getByRole('link', { name: /Technical · Backend engineer/ })).toHaveAttribute('href', '/interviews/a')

    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'HR' } })

    await vi.waitFor(() => expect(within(screen.getByRole('list', { name: 'Interviews' })).getAllByRole('link')).toHaveLength(1))
    expect(requested.at(-1)).toContain('type=HR')
  })

  it('invites the user to set up a first interview when there are none', async () => {
    fakeBackend({ 'GET /api/v1/interviews?page=0&size=10': () => Response.json(page([])) })
    renderAt('/interviews')

    expect(await screen.findByText('No interviews yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Set up an interview' })).toHaveAttribute('href', '/interviews/new')
  })
})

describe('HistoryPage past the last page', () => {
  it('says the page is empty and leads back to the first one', async () => {
    fakeBackend({
      'GET /api/v1/interviews?page=98&size=10': () => Response.json({ items: [], page: 98, size: 10, totalItems: 1, totalPages: 1 }),
      'GET /api/v1/interviews?page=0&size=10': () => Response.json(page([summary('i1', 'HR', 'Product manager')])),
    })
    renderAt('/interviews?page=98')

    expect(await screen.findByText('No interviews on this page.')).toBeInTheDocument()
    expect(screen.queryByText('No interviews yet.')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Back to page 1' }))
    expect(await screen.findByRole('list', { name: 'Interviews' })).toHaveTextContent('Product manager')
  })
})

describe('HistoryPage scores', () => {
  it('shows the overall score once there is a report', async () => {
    fakeBackend({
      'GET /api/v1/interviews?page=0&size=10': () =>
        Response.json(page([{ ...summary('a', 'HR', 'Designer'), overallScore: 3 }, summary('b', 'HR', 'Editor')])),
    })
    renderAt('/interviews')

    expect(await screen.findByRole('link', { name: /Designer/ })).toHaveTextContent('3.0 out of 5')
    expect(screen.getByRole('link', { name: /Editor/ })).not.toHaveTextContent('out of 5')
  })
})

describe('InterviewPage', () => {
  it('says when an interview does not exist (or is someone else’s)', async () => {
    fakeBackend({
      'GET /api/v1/interviews/zzz': () => problem(404, 'Interview not found', 'This interview does not exist.'),
      'GET /api/v1/interviews/zzz/transcript': () => problem(404, 'Interview not found', 'This interview does not exist.'),
    })
    renderAt('/interviews/zzz')

    expect(await screen.findByRole('heading', { name: 'Interview not found' })).toBeInTheDocument()
  })

  it('shows the transcript and deletes the interview after confirmation', async () => {
    let deleted = false
    fakeBackend({
      'GET /api/v1/interviews/i1': () => Response.json(interview),
      'GET /api/v1/interviews/i1/transcript': () =>
        Response.json([{ seq: 0, speaker: 'INTERVIEWER', text: 'Tell me about yourself.', startedOffsetMs: 0 }]),
      'GET /api/v1/auth/csrf': csrfRoute,
      'DELETE /api/v1/interviews/i1': () => {
        deleted = true
        return noContent()
      },
      'GET /api/v1/interviews?page=0&size=10': () => Response.json(page([])),
    })
    renderAt('/interviews/i1')

    expect(await screen.findByText('Tell me about yourself.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Delete interview' }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete it' }))

    expect(await screen.findByRole('heading', { name: 'Your interviews' })).toBeInTheDocument()
    expect(deleted).toBe(true)
  })
})
