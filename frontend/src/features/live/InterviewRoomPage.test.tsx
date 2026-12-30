import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { accessibilityProblems } from '../../test/axe'
import { csrfRoute, fakeBackend } from '../../test/fakeBackend'
import { FakeRecognition, FakeSpeechSynthesis, fakeVoice } from '../../test/fakeSpeech'
import { FakeWebSocket } from '../../test/fakeWebSocket'
import { AvatarController } from '../avatar/avatarController'
import type { Interview } from '../interviews/interviewsApi'
import { InterviewRoomPage } from './InterviewRoomPage'
import type { ServerMessage } from './protocol'

const interview: Interview = {
  id: 'i1',
  type: 'BEHAVIOURAL',
  targetRole: 'Backend engineer',
  seniority: 'MID',
  difficulty: 'STANDARD',
  durationMinutes: 10,
  persona: { key: 'priya', name: 'Priya', style: 'demanding', description: 'Direct.', voiceHints: [], avatarKey: 'priya' },
  status: 'CREATED',
  createdAt: '2026-12-09T10:00:00Z',
  startedAt: null,
  endedAt: null,
}

async function openRoom(status: Interview['status'] = 'CREATED', heading = 'Behavioural interview') {
  fakeBackend({
    'GET /api/v1/interviews/i1': () => Response.json({ ...interview, status }),
    'GET /api/v1/auth/csrf': csrfRoute,
    'POST /api/v1/interviews/i1/live-ticket': () => Response.json({ ticket: 't1' }),
  })
  render(
    <MemoryRouter initialEntries={['/interviews/i1/live']}>
      <Routes>
        <Route path="/interviews/:id/live" element={<InterviewRoomPage />} />
        <Route path="/interviews/:id" element={<p>Interview page</p>} />
      </Routes>
    </MemoryRouter>,
  )
  await screen.findByRole('heading', { name: heading })
}

function server(...messages: ServerMessage[]) {
  act(() => {
    for (const message of messages) FakeWebSocket.latest().receive(message)
  })
}

const sent = () => FakeWebSocket.latest().sent

const openSettings = () => fireEvent.click(screen.getByRole('button', { name: 'Audio settings' }))

/** The room connects one tick after it mounts. */
async function connect() {
  await waitFor(() => expect(FakeWebSocket.instances).toHaveLength(1))
  act(() => FakeWebSocket.latest().open())
}

describe('InterviewRoomPage', () => {
  beforeEach(() => {
    FakeWebSocket.install()
    localStorage.clear()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('speaks the question and reports it played only after the voice has finished', async () => {
    const synth = new FakeSpeechSynthesis().install()
    synth.voices = [fakeVoice('Zira', 'en-US', true), fakeVoice('Hemant', 'hi-IN')]
    await openRoom()
    await connect()
    server({ type: 'session.snapshot', state: 'THINKING', turns: [], elapsedSeconds: 0, remainingSeconds: 600 })
    server(
      { type: 'interviewer.text', turnId: '0', delta: 'Hello. Tell me about a project?' },
      { type: 'interviewer.text_end', turnId: '0', control: 'next_question' },
      { type: 'state', value: 'INTERVIEWER_SPEAKING' },
    )

    expect(synth.spoken).toEqual(['Hello.', 'Tell me about a project?'])
    expect(sent()).not.toContainEqual({ type: 'playback.finished', turnId: '0' })
    act(() => {
      synth.finishNext()
      synth.finishNext()
    })
    expect(sent()).toContainEqual({ type: 'playback.finished', turnId: '0' })
    openSettings()
    expect(screen.getByRole('combobox', { name: 'Voice' })).toHaveDisplayValue('Automatic (Zira)')
    expect(screen.queryByRole('option', { name: 'Hemant' })).not.toBeInTheDocument()
  })

  it('a blocked voice falls back to text and can be turned on with a click', async () => {
    const synth = new FakeSpeechSynthesis().install()
    await openRoom('IN_PROGRESS')
    await connect()
    server({
      type: 'session.snapshot', state: 'INTERVIEWER_SPEAKING', elapsedSeconds: 60, remainingSeconds: 540,
      turns: [{ turnId: '0', speaker: 'INTERVIEWER', text: 'Why this role?' }],
    })
    expect(synth.spoken).toEqual(['Why this role?'])
    act(() => synth.failNext('not-allowed'))

    expect(sent()).toContainEqual({ type: 'playback.finished', turnId: '0' })
    expect(screen.getByRole('alert')).toHaveTextContent('needs a click')
    fireEvent.click(screen.getByRole('button', { name: 'Turn voice on' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('answers by voice: the mic opens after the question is spoken, captions show, silence sends the answer', async () => {
    const synth = new FakeSpeechSynthesis().install()
    FakeRecognition.install()
    await openRoom()
    await connect()
    server({ type: 'session.snapshot', state: 'THINKING', turns: [], elapsedSeconds: 0, remainingSeconds: 600 })
    server(
      { type: 'interviewer.text', turnId: '0', delta: 'Tell me about a project?' },
      { type: 'interviewer.text_end', turnId: '0', control: 'next_question' },
      { type: 'state', value: 'INTERVIEWER_SPEAKING' },
      // The server's watchdog may open the turn before the voice is done: the mic must still wait.
      { type: 'state', value: 'LISTENING' },
    )
    expect(FakeRecognition.instances).toHaveLength(0)
    act(() => synth.finishNext())
    expect(FakeRecognition.instances).toHaveLength(1)
    expect(screen.getByRole('status')).toHaveTextContent('Speak your answer')

    act(() => FakeRecognition.latest().hear('I rebuilt billing', true))
    expect(screen.getByText('I rebuilt billing')).toBeInTheDocument()
    await waitFor(() => expect(sent()).toContainEqual(expect.objectContaining({
      type: 'turn.final', text: 'I rebuilt billing', timing: expect.objectContaining({ longPauses: null }),
    })), { timeout: 3000 })
    server({ type: 'transcript.final', turnId: '1', text: 'I rebuilt billing' }, { type: 'state', value: 'THINKING' })
    expect(FakeRecognition.latest().running).toBe(false)
  })

  it("I'm done ends the answer at once; a refused mic switches to typing", async () => {
    new FakeSpeechSynthesis().install()
    FakeRecognition.install()
    await openRoom()
    await connect()
    server({ type: 'session.snapshot', state: 'LISTENING', turns: [{ turnId: '0', speaker: 'INTERVIEWER', text: 'Q?' }], elapsedSeconds: 1, remainingSeconds: 599 })
    act(() => FakeRecognition.latest().hear('Short answer'))
    fireEvent.click(screen.getByRole('button', { name: "I'm done" }))
    expect(sent()).toContainEqual(expect.objectContaining({
      type: 'turn.final', text: 'Short answer', timing: expect.objectContaining({ longPauses: null }),
    }))

    server({ type: 'state', value: 'THINKING' }, { type: 'state', value: 'LISTENING' })
    act(() => FakeRecognition.latest().fail('not-allowed'))
    expect(screen.getByRole('alert')).toHaveTextContent('Microphone access was refused')
    expect(screen.getByLabelText('Your answer')).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Answer by voice' })).toBeInTheDocument()
  })

  it('shows the response time of a typed answer', async () => {
    await openRoom()
    await connect()
    server({ type: 'session.snapshot', state: 'LISTENING', turns: [{ turnId: '0', speaker: 'INTERVIEWER', text: 'Q?' }], elapsedSeconds: 1, remainingSeconds: 599 })
    expect(screen.getByRole('status')).toHaveTextContent('Your turn. Type your answer below.')
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'An answer' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send answer' }))
    server(
      { type: 'transcript.final', turnId: '1', text: 'An answer' },
      { type: 'state', value: 'THINKING' },
      { type: 'interviewer.text', turnId: '2', delta: 'Next?' },
    )
    expect(screen.queryByText(/Response time:/)).not.toBeInTheDocument()
    openSettings()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show diagnostics' }))
    expect(screen.getByText(/Response time: \d+\.\d s last reply/)).toBeInTheDocument()
    expect(screen.getByText('typed answer')).toBeInTheDocument()
  })

  it('captions can be hidden while the interviewer is heard, and the indicator says who speaks', async () => {
    const synth = new FakeSpeechSynthesis().install()
    await openRoom()
    await connect()
    server({ type: 'session.snapshot', state: 'THINKING', turns: [], elapsedSeconds: 0, remainingSeconds: 600 })
    server({ type: 'interviewer.text', turnId: '0', delta: 'Tell me about a project? ' })
    server({ type: 'interviewer.text_end', turnId: '0', control: 'next_question' }, { type: 'state', value: 'INTERVIEWER_SPEAKING' })
    expect(screen.getByRole('status')).toHaveTextContent('Priya is speaking')
    openSettings()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show captions' }))
    expect(screen.queryByText('Tell me about a project?')).not.toBeInTheDocument()
    expect(screen.getByText(/Captions are hidden/)).toBeInTheDocument()

    // Without a working voice, captions come back: they are the only way to follow the interview.
    act(() => synth.failNext('synthesis-failed'))
    expect(screen.getByText('Tell me about a project?')).toBeInTheDocument()
  })

  it('without WebGL the room explains there is no animated interviewer; it can be hidden, and motion reduced', async () => {
    new FakeSpeechSynthesis().install()
    await openRoom()
    await connect()
    server({ type: 'session.snapshot', state: 'READY', turns: [], elapsedSeconds: 0, remainingSeconds: 600 })
    expect(screen.getByText(/animated interviewer can't be shown/)).toBeInTheDocument()
    openSettings()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Reduce motion' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show the interviewer' }))
    expect(screen.queryByText(/animated interviewer can't be shown/)).not.toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Reduce motion' })).not.toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('callcoach.voice.v1') ?? '{}')).toMatchObject({ showAvatar: false, reduceMotion: true })
  })

  it('the avatar follows the interview: greeting, lip sync from the voice, listening, thinking', async () => {
    const synth = new FakeSpeechSynthesis().install()
    const phases = vi.spyOn(AvatarController.prototype, 'setPhase')
    const sentences = vi.spyOn(AvatarController.prototype, 'sentence')
    const silences = vi.spyOn(AvatarController.prototype, 'silence')
    await openRoom()
    await connect()
    server({ type: 'session.snapshot', state: 'THINKING', turns: [], elapsedSeconds: 0, remainingSeconds: 600 })
    expect(phases.mock.lastCall?.[0]).toBe('thinking')
    server({ type: 'interviewer.text', turnId: '0', delta: 'Hello. Tell me about a project? ' })
    expect(phases.mock.lastCall?.[0]).toBe('speaking')
    expect(phases.mock.lastCall?.[2]).toEqual({ greeting: true })
    server({ type: 'interviewer.text_end', turnId: '0', control: 'next_question' }, { type: 'state', value: 'INTERVIEWER_SPEAKING' })
    act(() => synth.finishNext())
    expect(sentences.mock.calls.map((c) => c[0])).toContain('Hello.')
    server({ type: 'state', value: 'LISTENING' })
    // The voice is still speaking the second sentence: the avatar keeps speaking until it ends.
    expect(phases.mock.lastCall?.[0]).toBe('speaking')
    act(() => synth.finishNext())
    expect(silences).toHaveBeenCalled()
    expect(phases.mock.lastCall?.[0]).toBe('listening')
  })

  it('turning the voice off is remembered', async () => {
    new FakeSpeechSynthesis().install()
    await openRoom()
    await connect()
    server({ type: 'session.snapshot', state: 'READY', turns: [], elapsedSeconds: 0, remainingSeconds: 600 })
    openSettings()
    fireEvent.click(screen.getByRole('checkbox', { name: "Speak the interviewer's replies" }))
    expect(JSON.parse(localStorage.getItem('callcoach.voice.v1') ?? '{}')).toMatchObject({ enabled: false, voiceURI: null })
  })

  it('runs a text interview: start, read, answer, retry, end', async () => {
    await openRoom()
    await connect()
    expect(FakeWebSocket.latest().url).toMatch(/\/api\/v1\/interviews\/i1\/live\?ticket=t1$/)
    server({ type: 'session.snapshot', state: 'READY', turns: [], elapsedSeconds: 0, remainingSeconds: 600 })

    fireEvent.click(screen.getByRole('button', { name: 'Start interview' }))
    expect(sent()).toContainEqual({ type: 'session.start', voiceMode: 'typed' })

    server(
      { type: 'state', value: 'THINKING' },
      { type: 'interviewer.text', turnId: '0', delta: 'Hello, I am Priya. ' },
    )
    expect(screen.getByRole('status')).toHaveTextContent('Priya is thinking…')
    server(
      { type: 'interviewer.text', turnId: '0', delta: 'Tell me about a project?' },
      { type: 'interviewer.text_end', turnId: '0', control: 'next_question' },
      { type: 'state', value: 'INTERVIEWER_SPEAKING' },
    )
    expect(sent()).toContainEqual({ type: 'playback.finished', turnId: '0' })
    expect(screen.getByText('Hello, I am Priya. Tell me about a project?')).toBeInTheDocument()
    expect(screen.getByText('10:00 left')).toBeInTheDocument()

    server({ type: 'state', value: 'LISTENING' })
    const box = screen.getByLabelText('Your answer')
    fireEvent.change(box, { target: { value: '  I rebuilt billing.  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send answer' }))
    expect(sent()).toContainEqual({ type: 'answer.text', text: 'I rebuilt billing.' })
    expect(box).toHaveValue('')

    server(
      { type: 'transcript.final', turnId: '1', text: 'I rebuilt billing.' },
      { type: 'state', value: 'THINKING' },
      { type: 'error', code: 'LLM_UNAVAILABLE', retryable: true, message: 'The interviewer could not answer just now. Try again.' },
      { type: 'state', value: 'LISTENING' },
    )
    expect(screen.getByText('I rebuilt billing.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(sent()).toContainEqual({ type: 'reply.retry' })
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'End interview' }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, end it' }))
    expect(sent()).toContainEqual({ type: 'session.end' })
    server({ type: 'state', value: 'ENDED' }, { type: 'session.ended', reason: 'CANDIDATE' })

    expect(screen.getByRole('heading', { name: 'Interview finished' })).toBeInTheDocument()
    expect(screen.getByText('You ended the interview.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View your report' })).toHaveAttribute('href', '/interviews/i1/report')
  })

  it('answers are only possible when it is the candidate’s turn', async () => {
    await openRoom()
    await connect()
    server({ type: 'session.snapshot', state: 'THINKING', turns: [], elapsedSeconds: 5, remainingSeconds: 595 })

    expect(screen.getByLabelText('Your answer')).toHaveAttribute('readonly')
    expect(screen.getByRole('button', { name: 'Pause' })).toBeDisabled()
  })

  it('rejoining mid-question marks the question as delivered and shows the conversation so far', async () => {
    await openRoom('IN_PROGRESS')
    await connect()
    server({
      type: 'session.snapshot', state: 'INTERVIEWER_SPEAKING', elapsedSeconds: 60, remainingSeconds: 540,
      turns: [{ turnId: '0', speaker: 'INTERVIEWER', text: 'Why this role?' }],
    })

    expect(sent()).toContainEqual({ type: 'playback.finished', turnId: '0' })
    expect(screen.getByText('Why this role?')).toBeInTheDocument()
  })

  it('pause and resume', async () => {
    await openRoom()
    await connect()
    server({ type: 'session.snapshot', state: 'LISTENING', turns: [{ turnId: '0', speaker: 'INTERVIEWER', text: 'Q?' }], elapsedSeconds: 1, remainingSeconds: 599 })

    fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
    expect(sent()).toContainEqual({ type: 'session.pause' })
    server({ type: 'state', value: 'PAUSED' })
    expect(screen.getByRole('status')).toHaveTextContent('Paused')
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }))
    expect(sent()).toContainEqual({ type: 'session.resume' })
  })

  it('shows a reconnecting notice when the connection drops', async () => {
    await openRoom()
    await connect()
    server({ type: 'session.snapshot', state: 'LISTENING', turns: [], elapsedSeconds: 1, remainingSeconds: 599 })
    act(() => FakeWebSocket.latest().drop())

    expect(screen.getByRole('alert')).toHaveTextContent('Reconnecting')
    expect(screen.getByLabelText('Your answer')).toHaveAttribute('readonly')
  })

  const question = { turnId: '0', speaker: 'INTERVIEWER' as const, text: 'Q?' }
  const listening = (...answers: string[]): ServerMessage => ({
    type: 'session.snapshot', state: 'LISTENING', elapsedSeconds: 1, remainingSeconds: 599,
    turns: [question, ...answers.map((text) => ({ turnId: '1', speaker: 'CANDIDATE' as const, text }))],
  })

  async function reconnect() {
    act(() => FakeWebSocket.latest().drop())
    await waitFor(() => expect(FakeWebSocket.instances).toHaveLength(2), { timeout: 3000 })
    act(() => FakeWebSocket.latest().open())
  }

  it('sends an answer again when the connection was already dead', async () => {
    await openRoom()
    await connect()
    server(listening())
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'An answer' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send answer' }))
    await reconnect()
    server(listening())
    expect(sent()).toEqual([{ type: 'answer.text', text: 'An answer' }])
  })

  it('does not send an answer twice when the server had it', async () => {
    await openRoom()
    await connect()
    server(listening())
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'An answer' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send answer' }))
    await reconnect()
    server(listening('An answer'))
    expect(sent()).toEqual([])
  })

  it('a dropped connection keeps the first half of a spoken answer', async () => {
    new FakeSpeechSynthesis().install()
    FakeRecognition.install()
    await openRoom()
    await connect()
    server(listening())
    act(() => FakeRecognition.latest().hear('First half'))
    await reconnect()
    expect(screen.getByText('First half')).toBeInTheDocument()
    server(listening())
    act(() => FakeRecognition.latest().hear('second half'))
    fireEvent.click(screen.getByRole('button', { name: "I'm done" }))
    expect(sent()).toEqual([{ type: 'turn.final', text: 'First half second half' }])
  })

  it('puts the words already heard in the answer box when speech recognition fails', async () => {
    new FakeSpeechSynthesis().install()
    FakeRecognition.install()
    await openRoom()
    await connect()
    server(listening())
    act(() => FakeRecognition.latest().hear('I rebuilt billing'))
    act(() => FakeRecognition.latest().fail('network'))
    expect(screen.getByLabelText('Your answer')).toHaveValue('I rebuilt billing')
  })

  it('keeps audio settings out of the way until asked for, and Escape returns to the button', async () => {
    new FakeSpeechSynthesis().install()
    FakeRecognition.install()
    await openRoom()
    await connect()
    server({ type: 'session.snapshot', state: 'READY', turns: [], elapsedSeconds: 0, remainingSeconds: 600 })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()

    openSettings()
    const panel = screen.getByRole('dialog', { name: 'Audio settings' })
    expect(panel).toHaveFocus()
    expect(screen.getByRole('combobox', { name: 'Pause that ends your answer' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show diagnostics' }))
    expect(screen.getByText(/Response times appear after your first answer/)).toBeInTheDocument()
    expect(await accessibilityProblems()).toEqual([])

    fireEvent.keyDown(panel, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Audio settings' })).toHaveFocus()
  })

  it('keeps the call controls below a scrollable conversation pane so they cannot cover answers', async () => {
    await openRoom()
    await connect()
    server({ type: 'session.snapshot', state: 'LISTENING', turns: [{ turnId: '0', speaker: 'INTERVIEWER', text: 'Q?' }], elapsedSeconds: 1, remainingSeconds: 599 })

    const dock = screen.getByRole('group', { name: 'Call controls' })
    const conversation = screen.getByRole('region', { name: 'Conversation' })
    const answer = screen.getByLabelText('Your answer')
    const pane = dock.previousElementSibling

    expect(dock.className).toContain('shrink-0')
    expect(dock.className).not.toContain('sticky')
    // The settings dialog is absolute against the dock, so the dock must stay a positioned containing block.
    expect(dock.className).toContain('relative')
    expect(pane).toHaveClass('overflow-y-auto')
    expect(pane).toContainElement(conversation)
    expect(pane).toContainElement(answer)
    expect(pane).not.toContainElement(dock)
    // A desktop min-height taller than a short window would push the in-flow dock below the fold.
    expect(dock.parentElement?.className).not.toContain('min-h-160')
  })

  it('an ended interview cannot be entered again', async () => {
    await openRoom('COMPLETED', 'This interview has ended')
    expect(FakeWebSocket.instances).toHaveLength(0)
  })

  it('reads whole replies to screen readers, and only when the interviewer cannot be heard', async () => {
    await openRoom() // no speech synthesis in this browser
    await connect()
    server({ type: 'session.snapshot', state: 'THINKING', turns: [], elapsedSeconds: 0, remainingSeconds: 600 })
    server({ type: 'interviewer.text', turnId: '0', delta: 'Tell me about ' })
    expect(screen.getByTestId('announcer')).toBeEmptyDOMElement()
    server({ type: 'interviewer.text', turnId: '0', delta: 'a project?' }, { type: 'interviewer.text_end', turnId: '0', control: 'next_question' })
    expect(screen.getByTestId('announcer')).toHaveTextContent('Priya: Tell me about a project?')
  })

  it('does not talk over the interviewer voice', async () => {
    new FakeSpeechSynthesis().install()
    await openRoom()
    await connect()
    server({ type: 'session.snapshot', state: 'LISTENING', turns: [{ turnId: '0', speaker: 'INTERVIEWER', text: 'Q?' }], elapsedSeconds: 1, remainingSeconds: 599 })
    expect(screen.getByTestId('announcer')).toBeEmptyDOMElement()
  })

  it('keeps the keyboard focus through a typed answer and has no WCAG problems that axe can find', async () => {
    await openRoom()
    await connect()
    server({ type: 'session.snapshot', state: 'LISTENING', turns: [{ turnId: '0', speaker: 'INTERVIEWER', text: 'Q?' }], elapsedSeconds: 1, remainingSeconds: 599 })
    expect(await accessibilityProblems()).toEqual([])
    const send = screen.getByRole('button', { name: 'Send answer' })
    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'An answer' } })
    send.focus()
    fireEvent.click(send)
    expect(screen.getByLabelText('Your answer')).toHaveFocus()
  })
})
