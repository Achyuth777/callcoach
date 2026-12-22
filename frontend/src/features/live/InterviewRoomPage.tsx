import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import { ApiError } from '../../api/client'
import { useResource } from '../../api/useResource'
import { ConfirmButton } from '../../components/ConfirmButton'
import { Loading, PageError } from '../../components/LoadState'
import { PageHeading } from '../../components/PageHeading'
import { Wordmark } from '../../components/Wordmark'
import { getInterview, type Interview } from '../interviews/interviewsApi'
import { TYPE_LABELS } from '../interviews/labels'
import type { LiveState, LiveTurn } from './liveState'
import { AnswerArea, AnswerModeControls, DoneButton, MicNotice } from './AnswerArea'
import { AudioSettings } from './AudioSettings'
import { TurnIndicator } from './RoomStatus'
import { AvatarController } from '../avatar/avatarController'
import { avatarPhase } from './avatarPhase'
import { InterviewerPanel } from './InterviewerPanel'
import type { EndReason } from './protocol'
import { describeTurn } from './turnPhase'
import { useLiveInterview } from './useLiveInterview'
import { useSpokenAnswer } from './voice/useSpokenAnswer'
import type { VoiceFailure } from './voice/interviewerVoice'
import { pickVoice, reducesMotion, useEnglishVoices, useVoiceSettings } from './voice/voiceSettings'

/** The live interview room: the interviewer speaks its questions; the candidate answers by voice or by typing. */
export function InterviewRoomPage() {
  const { id = '' } = useParams()
  const { resource, reload } = useResource(`live:${id}`, () => getInterview(id))

  if (resource.status === 'loading') return <Loading />
  if (resource.status === 'error') {
    if (resource.error instanceof ApiError && resource.error.status === 404) {
      return <Notice title="Interview not found" interviewId={null} />
    }
    return <PageError error={resource.error} onRetry={reload} />
  }
  const interview = resource.data
  if (interview.status !== 'CREATED' && interview.status !== 'IN_PROGRESS') {
    return <Notice title="This interview has ended" interviewId={interview.id} />
  }
  return <Room interview={interview} />
}

function Room({ interview }: { interview: Interview }) {
  const [voiceSettings, setVoiceSettings] = useVoiceSettings()
  const voices = useEnglishVoices()
  const voice = useMemo(
    () => pickVoice(voices, voiceSettings.voiceURI, interview.persona.voiceHints),
    [voices, voiceSettings.voiceURI, interview.persona.voiceHints],
  )
  const heading = useRef<HTMLHeadingElement>(null)
  const reduceMotion = reducesMotion(voiceSettings)
  const [avatar] = useState(() => new AvatarController({ style: interview.persona.style, reducedMotion: reduceMotion }))
  const [speech] = useState(() => ({
    sentence: (text: string) => avatar.sentence(text, performance.now()),
    word: (word: string) => avatar.word(word, performance.now()),
    silence: () => avatar.silence(),
  }))
  const live = useLiveInterview(interview.id, { enabled: voiceSettings.enabled, voice }, speech)
  const { state, voiceFailure, voiceBusy, timings, start, answer, spokenAnswer, repeat, retry, pause, resume, end, retryVoice } = live
  const yourTurn = state.session === 'LISTENING' && state.connection === 'open'
  const speechChosen = voiceSettings.answerMode === 'speech'
  // Names the candidate's turn by its question. A pause or a dropped connection does not end it.
  const turn = state.session === 'LISTENING' || state.session === 'PAUSED'
    ? (state.turns.filter((t) => t.speaker === 'INTERVIEWER').at(-1)?.turnId ?? '')
    : null
  // The mic opens on the candidate's turn, and only once the interviewer has finished speaking (no echo).
  // A mic failure switches to typing; useSpokenAnswer keeps the mic closed while it has a failure.
  const spoken = useSpokenAnswer(speechChosen && yourTurn && !voiceBusy, turn, voiceSettings.silenceMs, spokenAnswer)
  const answerMode = speechChosen && spoken.supported && spoken.failure === null ? 'speech' : 'typed'
  // Set once the candidate switches between voice and typing: only then does the focus follow.
  const [switched, setSwitched] = useState(false)
  // What the app layout knows about who is in the call.
  const guest = useOutletContext<{ guest?: boolean } | undefined>()?.guest ?? false
  const setAnswerMode = (mode: 'speech' | 'typed') => {
    setSwitched(true)
    if (mode === 'speech') spoken.clearFailure()
    setVoiceSettings({ ...voiceSettings, answerMode: mode })
  }
  const begin = () => {
    start(answerMode)
    heading.current?.focus() // the start button is about to disappear
  }
  const interviewer = interview.persona.name

  // The avatar follows the interview: phase from the session and voice, nods while the candidate's words arrive.
  const { phase, greeting } = avatarPhase(state, voiceBusy)
  useEffect(() => avatar.setPhase(phase, performance.now(), { greeting }), [avatar, phase, greeting])
  useEffect(() => avatar.setReducedMotion(reduceMotion, performance.now()), [avatar, reduceMotion])
  useEffect(() => {
    if (spoken.caption) avatar.candidateHeard(performance.now())
  }, [avatar, spoken.caption])
  useEffect(() => () => avatar.stop(), [avatar])
  // Captions can be hidden only while the interviewer is actually heard; otherwise text is all there is.
  const voiceOn = voiceSettings.enabled && voiceFailure === null
  const showCaptions = voiceSettings.showCaptions || !voiceOn

  if (state.endedReason) {
    return <Ended reason={state.endedReason} interviewId={interview.id} />
  }
  const started = state.session !== null && state.session !== 'READY'
  const [turnPhase] = describeTurn(state, interviewer, voiceBusy, voiceOn, answerMode, spoken.listening)
  const talking = turnPhase === 'speaking' || (turnPhase === 'listening' && spoken.caption !== '')
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3 sm:gap-4 sm:p-4 lg:min-h-160">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-[1.75rem] border border-white/10 bg-white/5 px-5 py-3">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Wordmark onDark to="/interviews" />
          <div>
            <PageHeading ref={heading} title={`${TYPE_LABELS[interview.type]} interview`}
              tabTitle={`Interview room, ${TYPE_LABELS[interview.type]}`} className="font-display text-lg font-medium" />
            <p className="text-sm text-silver">
              with {interviewer} · {interview.targetRole} · {interview.durationMinutes} min
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {guest && <p className="rounded-full border border-vivid-amber/50 px-3 py-1.5 text-xs text-vivid-amber">Guest demo</p>}
          {started && <Clock seconds={state.remainingSeconds} />}
        </div>
      </header>

      {/* On a phone the stage and answers scroll in this pane; the dock stays in view below them, never on top. */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-4 lg:overflow-hidden">
        <div className="flex shrink-0 flex-col lg:min-h-0 lg:shrink">
          <InterviewerPanel controller={avatar} avatarKey={interview.persona.avatarKey} name={interviewer}
            style={interview.persona.style} show={voiceSettings.showAvatar} phase={turnPhase}
            waving={talking && !reduceMotion} micOpen={spoken.listening} typing={answerMode === 'typed'} />
        </div>

        <div className="flex flex-col gap-3 rounded-[1.75rem] border border-white/10 bg-white/5 p-4 lg:min-h-0 lg:overflow-y-auto">
          <ConnectionBanner state={state} interviewId={interview.id} />
          {state.error && <ErrorBanner state={state} onRetry={retry} />}
          {voiceFailure && <VoiceNotice failure={voiceFailure} onRetry={retryVoice} />}
          {spoken.failure && spoken.failure !== 'unsupported' && <MicNotice failure={spoken.failure} />}

          {state.session === 'READY' && (
            <section className="flex flex-col gap-3">
              <h2 className="font-display text-h6 font-semibold">Ready when you are</h2>
              <p className="text-sm">
                {interviewer} speaks the questions, which also appear as text. Answer out loud: your answer ends when
                you pause, or when you click "I'm done". You can type instead at any time.
              </p>
              <p className="text-sm text-silver">
                Starting counts towards today's interviews. Avoid sharing personal information in your answers.
              </p>
              <AnswerModeControls settings={voiceSettings} onChange={setVoiceSettings} speechSupported={spoken.supported} />
              {!spoken.supported && <MicNotice failure="unsupported" />}
            </section>
          )}

          {started && (
            <>
              {showCaptions ? (
                <Conversation turns={state.turns} interviewer={interviewer} announce={!voiceOn} />
              ) : (
                <p className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-silver lg:flex-1">
                  Captions are hidden. The full transcript is on the interview page afterwards.
                </p>
              )}
              <TurnIndicator state={state} interviewer={interviewer} voiceBusy={voiceBusy} voiceOn={voiceOn}
                mode={answerMode} micOpen={spoken.listening} />
              <AnswerArea mode={answerMode} yourTurn={yourTurn} spoken={spoken} showCaption={showCaptions}
                onTyped={answer} onModeChange={setAnswerMode} switched={switched} />
            </>
          )}
        </div>
      </div>

      <div role="group" aria-label="Call controls"
        className="z-20 mx-auto flex w-fit max-w-full shrink-0 flex-wrap items-center justify-center gap-2 rounded-4xl border border-white/10 bg-ink p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_20px_50px_rgb(0_0_0/0.5)]">
        {state.session === 'READY' && (
          <button type="button" onClick={begin} disabled={state.connection !== 'open'}
            className="rounded-full bg-white px-7 py-3 text-sm font-semibold text-ink hover:bg-mist disabled:opacity-50">
            Start interview
          </button>
        )}
        {started && answerMode === 'speech' && <DoneButton listening={spoken.listening} onClick={spoken.finish} autoFocus={switched} />}
        {started && <Controls state={state} onRepeat={repeat} onPause={pause} onResume={resume} />}
        <AudioSettings settings={voiceSettings} onChange={setVoiceSettings} voices={voices} chosen={voice}
          unsupported={voiceFailure === 'unsupported'} speechSupported={spoken.supported} timings={timings} />
        {started && (
          <ConfirmButton tone="call" label="End interview" question="End the interview now?" confirmLabel="Yes, end it"
            cancelLabel="Keep going" disabled={state.connection !== 'open'} onConfirm={end} />
        )}
      </div>
    </div>
  )
}

function Conversation({ turns, interviewer, announce }: {
  turns: LiveTurn[]
  interviewer: string
  /** The interviewer cannot be heard, so a screen reader should read the replies. */
  announce: boolean
}) {
  const box = useRef<HTMLElement>(null)
  const last = turns[turns.length - 1]
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight
  }, [turns.length, last?.text])

  const finished = turns.filter((t) => t.speaker === 'INTERVIEWER' && !t.streaming).at(-1)

  return (
    <>
      {/* Whole replies only: the visible list changes with every few letters that arrive. */}
      <p aria-live="polite" className="sr-only" data-testid="announcer">
        {announce && finished ? `${interviewer}: ${finished.text}` : ''}
      </p>
      <section ref={box} tabIndex={0} aria-label="Conversation" className="relative max-h-[50vh] min-h-40 overflow-y-auto scroll-smooth rounded-2xl p-1 lg:max-h-none lg:flex-1">
        <ol className="flex flex-col gap-3">
          {turns.map((turn) => (
            <li key={turn.turnId}
              className={turn.speaker === 'CANDIDATE'
                ? 'self-end max-w-[85%] rounded-2xl rounded-tr-md bg-white px-4 py-3 text-sm text-ink'
                : 'self-start max-w-[85%] rounded-2xl rounded-tl-md bg-white/10 px-4 py-3 text-sm text-white'}>
              <span className="block text-xs font-medium opacity-70">{turn.speaker === 'CANDIDATE' ? 'You' : interviewer}</span>
              {turn.text}
              {turn.streaming && <span aria-hidden="true" className="ml-0.5 animate-pulse">▍</span>}
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}

interface ControlsProps {
  state: LiveState
  onRepeat: () => void
  onPause: () => void
  onResume: () => void
}

function Controls({ state, onRepeat, onPause, onResume }: ControlsProps) {
  const open = state.connection === 'open'
  const hasQuestion = state.turns.some((t) => t.speaker === 'INTERVIEWER' && !t.streaming)
  const button = 'rounded-full border border-white/25 bg-white/5 px-5 py-3 text-sm hover:bg-white/15 disabled:opacity-40'

  return (
    <>
      {state.session === 'PAUSED' ? (
        <button type="button" className={button} onClick={onResume} disabled={!open}>Resume</button>
      ) : (
        <button type="button" className={button} onClick={onPause}
          disabled={!open || (state.session !== 'LISTENING' && state.session !== 'INTERVIEWER_SPEAKING')}>Pause</button>
      )}
      <button type="button" className={button} onClick={onRepeat}
        disabled={!open || state.session !== 'LISTENING' || !hasQuestion}>Repeat question</button>
    </>
  )
}

const VOICE_NOTICES: Record<VoiceFailure, string> = {
  unsupported: "This browser can't speak, so the interviewer's replies appear as text only.",
  blocked: 'Your browser needs a click before it can speak. Until then, replies appear as text only.',
  error: 'The voice stopped working, so replies appear as text only.',
}

function VoiceNotice({ failure, onRetry }: { failure: VoiceFailure; onRetry: () => void }) {
  return (
    <div role={failure === 'unsupported' ? 'note' : 'alert'} className="flex flex-wrap items-center gap-3 rounded-2xl border border-vivid-amber/40 bg-vivid-amber/10 px-4 py-3 text-sm text-amber-100">
      <span>{VOICE_NOTICES[failure]}</span>
      {failure !== 'unsupported' && (
        <button type="button" onClick={onRetry}
          className="rounded-full border border-vivid-amber/60 px-4 py-1.5 text-sm font-medium hover:bg-vivid-amber/20">
          Turn voice on
        </button>
      )}
    </div>
  )
}

const CONNECTION_MESSAGES = {
  reconnecting: 'Connection lost. Reconnecting… Your interview and your answer so far are kept for 2 minutes.',
  closed: 'Disconnected.',
  replaced: 'This interview was opened in another tab or window, so this one stopped.',
  signedOut: 'You signed out, so the interview was disconnected. Sign in again within 2 minutes to continue it.',
  lost: 'The connection could not be restored.',
} as const

function ConnectionBanner({ state, interviewId }: { state: LiveState; interviewId: string }) {
  if (state.connection === 'open') return null
  if (state.connection === 'connecting') return <p className="text-sm text-silver">Connecting…</p>
  return (
    <div role="alert" className="rounded-2xl border border-vivid-amber/40 bg-vivid-amber/10 px-4 py-3 text-sm text-amber-100">
      {CONNECTION_MESSAGES[state.connection]}{' '}
      {(state.connection === 'closed' || state.connection === 'lost' || state.connection === 'replaced') && (
        <Link to={`/interviews/${interviewId}`} className="font-medium underline">Back to the interview</Link>
      )}
      {/* A full page load: the app still believes it is signed in, and would send a router link straight back. */}
      {state.connection === 'signedOut' && <a href="/login" className="font-medium underline">Sign in again</a>}
    </div>
  )
}

function ErrorBanner({ state, onRetry }: { state: LiveState; onRetry: () => void }) {
  const error = state.error
  if (!error) return null
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-sm text-red-100">
      <span>{error.message}</span>
      {state.canRetryReply && state.session === 'LISTENING' && (
        <button type="button" onClick={onRetry} disabled={state.connection !== 'open'}
          className="rounded-full border border-red-300/60 px-4 py-1.5 text-sm font-medium hover:bg-red-500/30">Try again</button>
      )}
    </div>
  )
}

function Clock({ seconds }: { seconds: number }) {
  const minutes = Math.floor(seconds / 60)
  const rest = String(seconds % 60).padStart(2, '0')
  return (
    <p role="timer" className="rounded-full bg-white/10 px-4 py-2 text-sm whitespace-nowrap tabular-nums" aria-label={`${minutes} minutes ${rest} seconds left`}>
      {minutes}:{rest} left
    </p>
  )
}

const END_MESSAGES: Record<EndReason, string> = {
  CANDIDATE: 'You ended the interview.',
  INTERVIEWER: 'The interviewer closed the interview.',
  TIME_LIMIT: 'Time is up, so the interview has ended.',
  ABANDONED: 'The interview stopped because it was disconnected or paused for too long.',
  FAILED: 'Something went wrong on our side and the interview had to stop.',
}

function Ended({ reason, interviewId }: { reason: EndReason; interviewId: string }) {
  return (
    <Card>
      <PageHeading title="Interview finished" className="font-display text-h3 font-semibold" />
      <p className="text-silver">{END_MESSAGES[reason]}</p>
      <Link to={`/interviews/${interviewId}/report`}
        className="rounded-full bg-white px-7 py-3 text-sm font-semibold text-ink hover:bg-mist">
        View your report
      </Link>
    </Card>
  )
}

function Notice({ title, interviewId }: { title: string; interviewId: string | null }) {
  return (
    <Card>
      <PageHeading title={title} className="font-display text-h3 font-semibold" />
      <Link to={interviewId ? `/interviews/${interviewId}` : '/interviews'} className="text-sm font-medium underline">
        {interviewId ? 'View the interview' : 'Back to your interviews'}
      </Link>
    </Card>
  )
}

/** A glass card in the middle of the dark screen, for before and after the call. */
function Card({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center p-4">
      <section className="hero-light w-full max-w-md rounded-[1.75rem] border border-white/10 p-px">
        <div className="flex flex-col items-center gap-4 rounded-[1.7rem] bg-ink/80 p-8 text-center">{children}</div>
      </section>
    </div>
  )
}
