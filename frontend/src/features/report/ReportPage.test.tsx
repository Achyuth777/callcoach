import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetCsrf } from '../../api/client'
import { csrfRoute, fakeBackend, problem, type FakeRoute } from '../../test/fakeBackend'
import type { Interview } from '../interviews/interviewsApi'
import type { Evaluation, Report } from './reportApi'
import { ReportPage } from './ReportPage'
import { POLL_MS, SLOW_AFTER_MS, WAITING_POLL_MS } from './useEvaluation'

const interview: Interview = {
  id: 'i1', type: 'HR', targetRole: 'Product manager', seniority: 'SENIOR', difficulty: 'STANDARD', durationMinutes: 10,
  persona: { key: 'alex', name: 'Alex', style: 'friendly', description: 'Warm.', voiceHints: [], avatarKey: 'alex' },
  status: 'COMPLETED', createdAt: '2026-12-09T10:00:00Z', startedAt: '2026-12-09T10:01:00Z', endedAt: '2026-12-09T10:09:00Z',
}

const report: Report = {
  overallScore: 3,
  summary: 'A solid interview.',
  strengths: ['Clear motivation'],
  improvements: ['Give examples'],
  criteria: [
    { key: 'motivation_fit', label: 'Motivation and fit', description: 'Why this role.', score: 4, feedback: 'Specific reasons.',
      evidence: [{ turnSeq: 1, quote: 'I enjoy working with teams' }] },
    { key: 'self_awareness', label: 'Self-awareness', description: 'Knows own limits.', score: 2, feedback: 'Stay concrete.', evidence: [] },
  ],
  questions: [{ question: 'Why this role?', answerSummary: 'Likes teams.', strongPoints: ['Honest'], missingPoints: ['No example'],
    strongerAnswerOutline: 'Name one product.' }],
  deliveryEstimates: { answersMeasured: 2, wordsPerMinute: 142, fillerWordsPerMinute: 2.5, longPauses: null, averageStartDelaySeconds: 1.4 },
  rubricVersion: 'hr-v1',
}

const done: Evaluation = { status: 'COMPLETED', report, waitingUntil: null }
const only = (status: Evaluation['status']): Evaluation => ({ status, report: null, waitingUntil: null })

function open(evaluation: FakeRoute, more: Record<string, FakeRoute> = {}) {
  const backend = fakeBackend({
    'GET /api/v1/interviews/i1': () => Response.json(interview),
    'GET /api/v1/interviews/i1/transcript': () => Response.json([
      { seq: 0, speaker: 'INTERVIEWER', text: 'Why this role?', startedOffsetMs: 0 },
      { seq: 1, speaker: 'CANDIDATE', text: 'Well, I enjoy working with teams.', startedOffsetMs: 5000 },
    ]),
    'GET /api/v1/interviews/i1/evaluation': evaluation,
    'GET /api/v1/auth/csrf': csrfRoute,
    ...more,
  })
  render(
    <MemoryRouter initialEntries={['/interviews/i1/report']}>
      <Routes><Route path="/interviews/:id/report" element={<ReportPage />} /></Routes>
    </MemoryRouter>,
  )
  return backend
}

const settle = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms))

/** The last answer repeats. */
function inTurn(...answers: (Evaluation | Response)[]): FakeRoute {
  let i = 0
  return () => {
    const next = answers[Math.min(i++, answers.length - 1)]
    return next instanceof Response ? next.clone() : Response.json(next)
  }
}

describe('ReportPage', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    resetCsrf()
  })

  it('shows the scores, feedback and quotes that link to the transcript', async () => {
    open(inTurn(done))
    await settle()

    expect(screen.getByText('3.0')).toBeInTheDocument()
    expect(screen.getByText(/judged for a senior role/)).toBeInTheDocument()
    expect(screen.getByText('A solid interview.')).toBeInTheDocument()
    const criterion = screen.getByRole('heading', { name: 'Motivation and fit' }).closest('li')!
    expect(within(criterion).getByText('4 out of 5')).toBeInTheDocument()
    expect(within(criterion).getByText(/“I enjoy working with teams”/)).toBeInTheDocument()
    const target = within(criterion).getByRole('link', { name: 'See in transcript' }).getAttribute('href')!
    expect(document.querySelector(target)).toHaveTextContent('Well, I enjoy working with teams.')
    expect(screen.getByText('Name one product.')).toBeInTheDocument()
  })

  it('says when a score has no quote', async () => {
    open(inTurn(done))
    await settle()
    const criterion = screen.getByRole('heading', { name: 'Self-awareness' }).closest('li')!
    expect(within(criterion).getByText('No quote from your answers backs up this score.')).toBeInTheDocument()
  })

  it('labels delivery as an estimate and does not show unmeasured pauses as zero', async () => {
    open(inTurn(done))
    await settle()
    const card = screen.getByRole('heading', { name: 'How you spoke (estimate)' }).closest('section')!
    expect(within(card).getByText('142')).toBeInTheDocument()
    expect(within(card).getByText('not measured')).toBeInTheDocument()
    expect(within(card).queryByText('0')).not.toBeInTheDocument()
  })

  it('explains missing delivery estimates', async () => {
    open(inTurn({ status: 'COMPLETED', report: { ...report, deliveryEstimates: null }, waitingUntil: null }))
    await settle()
    expect(screen.getByText(/needs at least 20 seconds of spoken answers/)).toBeInTheDocument()
  })

  it('waits for the report, also through a server hiccup, and stops asking once it is there', async () => {
    const backend = open(inTurn(only('PENDING'), problem(502, 'Bad gateway', 'Down.'), only('RUNNING'), done))
    await settle()
    expect(screen.getByRole('status')).toHaveTextContent('Your report is being prepared')
    await settle(POLL_MS)
    expect(screen.getByRole('status')).toHaveTextContent('Your report is being prepared')
    await settle(POLL_MS)
    await settle(POLL_MS)
    expect(screen.getByText('A solid interview.')).toBeInTheDocument()
    const calls = backend.mock.calls.length
    await settle(POLL_MS * 5)
    expect(backend.mock.calls.length).toBe(calls)
  })

  it('says when it takes longer than usual', async () => {
    open(inTurn(only('PENDING')))
    await settle()
    expect(screen.getByRole('status')).not.toHaveTextContent('longer than usual')
    await settle(SLOW_AFTER_MS + POLL_MS)
    expect(screen.getByRole('status')).toHaveTextContent('longer than usual')
  })

  it('says when the report waits for the AI quota, and asks only now and then', async () => {
    const backend = open(inTurn({ ...only('PENDING'), waitingUntil: '2026-12-10T08:00:00Z' }, done))
    await settle()
    expect(screen.getByRole('status')).toHaveTextContent(/quota is used up.* after .*2026/)
    const calls = backend.mock.calls.length
    await settle(POLL_MS * 5)
    expect(backend.mock.calls.length).toBe(calls)
    await settle(WAITING_POLL_MS)
    expect(screen.getByText('A solid interview.')).toBeInTheDocument()
  })

  it('a failed report can be tried again', async () => {
    let retried = 0
    open(inTurn(only('FAILED'), only('PENDING'), done), {
      'POST /api/v1/interviews/i1/evaluation/retry': () => {
        retried++
        return new Response(null, { status: 202 })
      },
    })
    await settle()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await settle()
    expect(retried).toBe(1)
    expect(screen.getByRole('status')).toHaveTextContent('being prepared')
    await settle(POLL_MS)
    expect(screen.getByText('A solid interview.')).toBeInTheDocument()
  })

  it('shows why a retry was refused', async () => {
    open(inTurn(only('FAILED')), {
      'POST /api/v1/interviews/i1/evaluation/retry': () => problem(429, 'Too many attempts', 'Try again in 700 seconds.'),
    })
    await settle()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await settle()
    expect(screen.getByRole('alert')).toHaveTextContent('Try again in 700 seconds.')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled()
  })

  it('explains short interviews and interviews without a report, and keeps the transcript', async () => {
    open(inTurn(only('NOT_ENOUGH_TO_EVALUATE')))
    await settle()
    expect(screen.getByRole('heading', { name: 'Not enough to evaluate' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Transcript' })).toBeInTheDocument()
  })

  it('says when there is no report', async () => {
    open(inTurn(problem(404, 'No report', 'This interview has no report.')))
    await settle()
    expect(screen.getByRole('heading', { name: 'No report' })).toBeInTheDocument()
  })
})
