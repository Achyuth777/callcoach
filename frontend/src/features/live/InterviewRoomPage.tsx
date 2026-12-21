import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../../api/client'
import { useResource } from '../../api/useResource'
import { ConfirmButton } from '../../components/ConfirmButton'
import { Loading, PageError } from '../../components/LoadState'
import { PageHeading } from '../../components/PageHeading'
import { getInterview, type Interview } from '../interviews/interviewsApi'
import { TYPE_LABELS } from '../interviews/labels'
import type { LiveState, LiveTurn } from './liveState'
import { AnswerArea, AnswerModeControls, MicNotice } from './AnswerArea'
import { TimingPanel, TurnIndicator } from './RoomStatus'
import { AvatarController } from '../avatar/avatarController'
import { avatarPhase } from './avatarPhase'
import { InterviewerPanel } from './InterviewerPanel'
import type { EndReason } from './protocol'
import { useLiveInterview } from './useLiveInterview'
import { useSpokenAnswer } from './voice/useSpokenAnswer'
import type { VoiceFailure } from './voice/interviewerVoice'
import { pickVoice, reducesMotion, useEnglishVoices, useVoiceSettings, type VoiceSettings } from './voice/voiceSettings'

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
  // The mic opens on the candidate's turn, and only once the interviewer has finished speaking (no echo).
  // A mic failure switches to typing; useSpokenAnswer keeps the mic closed while it has a failure.
  const spoken = useSpokenAnswer(speechChosen && yourTurn && !voiceBusy, voiceSettings.silenceMs, spokenAnswer)
  const answerMode = speechChosen && spoken.supported && spoken.failure === null ? 'speech' : 'typed'
  const setAnswerMode = (mode: 'speech' | 'typed') => {
    if (mode === 'speech') spoken.clearFailure()
    setVoiceSettings({ ...voiceSettings, answerMode: mode })
  }
  const begin = () => {
    start(answerMode)
    heading.current?.focus() // the start button is about to disappear
  }
  const voiceControls = (
    <VoiceControls settings={voiceSettings} onChange={setVoiceSettings} voices={voices} chosen={voice}
      unsupported={voiceFailure === 'unsupported'} />
  )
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
  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <PageHeading ref={heading} title={`${TYPE_LABELS[interview.type]} interview`} tabTitle={`Interview room, ${TYPE_LABELS[interview.type]}`} />
          <p className="text-sm text-slate-600">
            with {interviewer} · {interview.targetRole} · {interview.durationMinutes} min
          </p>
        </div>
        {started && <Clock seconds={state.remainingSeconds} />}
      </header>

      {voiceSettings.showAvatar && (
        <InterviewerPanel controller={avatar} avatarKey={interview.persona.avatarKey} name={interviewer} />
      )}
      <ConnectionBanner state={state} interviewId={interview.id} />
      {state.error && <ErrorBanner state={state} onRetry={retry} />}
      {voiceFailure && <VoiceNotice failure={voiceFailure} onRetry={retryVoice} />}
      {spoken.failure && spoken.failure !== 'unsupported' && <MicNotice failure={spoken.failure} />}

      {state.session === 'READY' && (
        <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-slate-900">Ready when you are</h2>
          <p className="text-sm text-slate-700">
            {interviewer} speaks the questions, which also appear as text. Answer out loud: your answer ends when
            you pause, or when you click "I'm done". You can type instead at any time.
          </p>
          <p className="text-sm text-slate-600">
            Starting counts towards today's interviews. Avoid sharing personal information in your answers.
          </p>
          {voiceControls}
          <AnswerModeControls settings={voiceSettings} onChange={setVoiceSettings} speechSupported={spoken.supported} />
          {!spoken.supported && <MicNotice failure="unsupported" />}
          <button type="button" onClick={begin} disabled={state.connection !== 'open'}
            className="self-start rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
            Start interview
          </button>
        </section>
      )}

      {started && (
        <>
          {showCaptions ? (
            <Conversation turns={state.turns} interviewer={interviewer} announce={!voiceOn} />
          ) : (
            <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm">
              Captions are hidden. The full transcript is on the interview page afterwards.
            </p>
          )}
          <TurnIndicator state={state} interviewer={interviewer} voiceBusy={voiceBusy} voiceOn={voiceOn}
            mode={answerMode} micOpen={spoken.listening} />
          <AnswerArea mode={answerMode} yourTurn={yourTurn} spoken={spoken} showCaption={showCaptions}
            onTyped={answer} onModeChange={setAnswerMode} />
          <Controls state={state} onRepeat={repeat} onPause={pause} onResume={resume} onEnd={end} />
          {voiceControls}
          <TimingPanel timings={timings} />
        </>
      )}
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
      <section ref={box} tabIndex={0} aria-label="Conversation" className="relative max-h-[50vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <ol className="flex flex-col gap-3">
          {turns.map((turn) => (
            <li key={turn.turnId}
              className={turn.speaker === 'CANDIDATE'
                ? 'self-end max-w-[85%] rounded-lg bg-indigo-50 px-3 py-2 text-sm text-slate-900'
                : 'self-start max-w-[85%] rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-900'}>
              <span className="block text-xs font-medium text-slate-600">{turn.speaker === 'CANDIDATE' ? 'You' : interviewer}</span>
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
  onEnd: () => void
}

function Controls({ state, onRepeat, onPause, onResume, onEnd }: ControlsProps) {
  const open = state.connection === 'open'
  const hasQuestion = state.turns.some((t) => t.speaker === 'INTERVIEWER' && !t.streaming)
  const button = 'rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50'

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={button} onClick={onRepeat}
        disabled={!open || state.session !== 'LISTENING' || !hasQuestion}>Repeat question</button>
      {state.session === 'PAUSED' ? (
        <button type="button" className={button} onClick={onResume} disabled={!open}>Resume</button>
      ) : (
        <button type="button" className={button} onClick={onPause}
          disabled={!open || (state.session !== 'LISTENING' && state.session !== 'INTERVIEWER_SPEAKING')}>Pause</button>
      )}
      <ConfirmButton label="End interview" question="End the interview now?" confirmLabel="Yes, end it"
        cancelLabel="Keep going" disabled={!open} onConfirm={onEnd} />
    </div>
  )
}

interface VoiceControlsProps {
  settings: VoiceSettings
  onChange: (next: VoiceSettings) => void
  voices: SpeechSynthesisVoice[]
  /** The voice in use when "Automatic" is selected. */
  chosen: SpeechSynthesisVoice | null
  unsupported: boolean
}

function VoiceControls({ settings, onChange, voices, chosen, unsupported }: VoiceControlsProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-700">
      <label className="flex min-h-6 items-center gap-2">
        <input type="checkbox" checked={settings.enabled} disabled={unsupported}
          onChange={(e) => onChange({ ...settings, enabled: e.target.checked })} />
        Speak the interviewer's replies
      </label>
      {settings.enabled && !unsupported && (
        <label className="flex min-h-6 items-center gap-2">
          <input type="checkbox" checked={settings.showCaptions}
            onChange={(e) => onChange({ ...settings, showCaptions: e.target.checked })} />
          Show captions
        </label>
      )}
      <label className="flex min-h-6 items-center gap-2">
        <input type="checkbox" checked={settings.showAvatar}
          onChange={(e) => onChange({ ...settings, showAvatar: e.target.checked })} />
        Show the interviewer
      </label>
      {settings.showAvatar && (
        <label className="flex min-h-6 items-center gap-2">
          <input type="checkbox" checked={reducesMotion(settings)}
            onChange={(e) => onChange({ ...settings, reduceMotion: e.target.checked })} />
          Reduce motion
        </label>
      )}
      {settings.enabled && !unsupported && voices.length > 0 && (
        <label className="flex min-h-6 items-center gap-2">
          Voice
          <select value={settings.voiceURI ?? ''} onChange={(e) => onChange({ ...settings, voiceURI: e.target.value || null })}
            className="max-w-xs rounded-md border border-slate-500 px-2 py-1 text-sm">
            <option value="">Automatic{chosen ? ` (${chosen.name})` : ''}</option>
            {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}
          </select>
        </label>
      )}
    </div>
  )
}

const VOICE_NOTICES: Record<VoiceFailure, string> = {
  unsupported: "This browser can't speak, so the interviewer's replies appear as text only.",
  blocked: 'Your browser needs a click before it can speak. Until then, replies appear as text only.',
  error: 'The voice stopped working, so replies appear as text only.',
}

function VoiceNotice({ failure, onRetry }: { failure: VoiceFailure; onRetry: () => void }) {
  return (
    <div role={failure === 'unsupported' ? 'note' : 'alert'} className="flex flex-wrap items-center gap-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
      <span>{VOICE_NOTICES[failure]}</span>
      {failure !== 'unsupported' && (
        <button type="button" onClick={onRetry}
          className="rounded-md border border-amber-300 px-3 py-1 text-sm font-medium hover:bg-amber-100">
          Turn voice on
        </button>
      )}
    </div>
  )
}

const CONNECTION_MESSAGES = {
  reconnecting: 'Connection lost. Reconnecting… Your interview is kept for 2 minutes.',
  closed: 'Disconnected.',
  replaced: 'This interview was opened in another tab or window, so this one stopped.',
  signedOut: 'You signed out, so the interview was disconnected. Sign in again within 2 minutes to continue it.',
  lost: 'The connection could not be restored.',
} as const

function ConnectionBanner({ state, interviewId }: { state: LiveState; interviewId: string }) {
  if (state.connection === 'open') return null
  if (state.connection === 'connecting') return <p className="text-sm text-slate-600">Connecting…</p>
  return (
    <div role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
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
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
      <span>{error.message}</span>
      {state.canRetryReply && state.session === 'LISTENING' && (
        <button type="button" onClick={onRetry} disabled={state.connection !== 'open'}
          className="rounded-md border border-red-300 px-3 py-1 text-sm font-medium hover:bg-red-100">Try again</button>
      )}
    </div>
  )
}

function Clock({ seconds }: { seconds: number }) {
  const minutes = Math.floor(seconds / 60)
  const rest = String(seconds % 60).padStart(2, '0')
  return (
    <p role="timer" className="rounded-md bg-slate-100 px-3 py-1.5 font-mono text-sm text-slate-800" aria-label={`${minutes} minutes ${rest} seconds left`}>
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
    <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <PageHeading title="Interview finished" />
      <p className="text-sm text-slate-700">{END_MESSAGES[reason]}</p>
      <Link to={`/interviews/${interviewId}/report`}
        className="self-start rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
        View your report
      </Link>
    </section>
  )
}

function Notice({ title, interviewId }: { title: string; interviewId: string | null }) {
  return (
    <div className="flex flex-col gap-2">
      <PageHeading title={title} />
      <Link to={interviewId ? `/interviews/${interviewId}` : '/interviews'} className="text-sm font-medium text-indigo-700 underline">
        {interviewId ? 'View the interview' : 'Back to your interviews'}
      </Link>
    </div>
  )
}
