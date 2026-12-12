import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type RefObject } from 'react'
import { MAX_ANSWER_CHARS } from './protocol'
import type { ListenFailure } from './voice/answerListener'
import type { SpokenAnswer } from './voice/useSpokenAnswer'
import { SILENCE_CHOICES_MS, type VoiceSettings } from './voice/voiceSettings'

/** The candidate's side of the turn: spoken answer with live captions, or the typed answer box (FR-28). */
export function AnswerArea(props: {
  mode: 'speech' | 'typed'
  /** It is the candidate's turn and the connection is open. */
  yourTurn: boolean
  spoken: SpokenAnswer
  /** Show what the mic hears (captions can be hidden, FR-22). */
  showCaption: boolean
  onTyped: (text: string) => boolean
  onModeChange: (mode: 'speech' | 'typed') => void
}) {
  const { mode, yourTurn, spoken, showCaption, onTyped, onModeChange } = props
  // Switching replaces the button that was just used: the focus moves to the new way of answering.
  const [switched, setSwitched] = useState(false)
  const change = (next: 'speech' | 'typed') => {
    setSwitched(true)
    onModeChange(next)
  }
  const link = 'py-0.5 text-sm font-medium text-indigo-700 underline disabled:opacity-50'
  if (mode === 'speech') {
    return (
      <section aria-label="Your answer" className="flex flex-col gap-3">
        <div className="min-h-16 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-sm text-slate-900">
          <span className="block text-xs font-medium text-slate-600">
            {spoken.listening ? 'You (listening…)' : 'You'}
          </span>
          {showCaption && spoken.caption
            ? spoken.caption
            : <span className="text-slate-600">{spoken.listening ? (spoken.caption ? 'Hearing you…' : 'Speak your answer.') : ' '}</span>}
        </div>
        {spoken.nothingHeard && (
          <p role="alert" className="text-sm text-amber-800">I didn't catch anything. Speak your answer, or type it instead.</p>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <DoneButton listening={spoken.listening} onClick={spoken.finish} autoFocus={switched} />
          <button type="button" className={link} onClick={() => change('typed')}>Type instead</button>
        </div>
      </section>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <AnswerForm enabled={yourTurn} onSubmit={onTyped} autoFocus={switched} />
      {spoken.supported && (
        <button type="button" className={`self-start ${link}`} onClick={() => change('speech')}>
          Answer by voice
        </button>
      )}
    </div>
  )
}

/** Never really disabled between turns, so that the keyboard focus can stay on it for the whole interview. */
function DoneButton({ listening, onClick, autoFocus }: { listening: boolean; onClick: () => void; autoFocus: boolean }) {
  const button = useRef<HTMLButtonElement>(null)
  useFocusOnMount(button, autoFocus)
  return (
    <button ref={button} type="button" aria-disabled={!listening} onClick={() => listening && onClick()}
      className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 aria-disabled:cursor-default aria-disabled:opacity-60">
      I'm done
    </button>
  )
}

function useFocusOnMount(target: RefObject<HTMLElement | null>, enabled: boolean) {
  const [wanted] = useState(enabled)
  useEffect(() => {
    if (wanted) target.current?.focus()
  }, [target, wanted])
}

const MIC_NOTICES: Record<ListenFailure, string> = {
  unsupported: "This browser can't recognise speech, so answers are typed. Chrome and Edge can answer by voice.",
  denied: 'Microphone access was refused, so answers are typed. To answer by voice, allow the microphone for this site, then choose "Answer by voice".',
  'no-mic': 'No microphone was found, so answers are typed. Connect one, then choose "Answer by voice".',
  error: 'Speech recognition stopped working, so answers are typed. You can try "Answer by voice" again.',
}

export function MicNotice({ failure }: { failure: ListenFailure }) {
  return <p role={failure === 'unsupported' ? 'note' : 'alert'} className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">{MIC_NOTICES[failure]}</p>
}

/** Choices made before starting: answer by voice or typing, and how long a pause ends a spoken answer. */
export function AnswerModeControls({ settings, onChange, speechSupported }: {
  settings: VoiceSettings
  onChange: (next: VoiceSettings) => void
  speechSupported: boolean
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-700">
      <div role="radiogroup" aria-labelledby="answer-mode-label" className="flex items-center gap-3">
        <span id="answer-mode-label">Answer by</span>
        <label className="flex min-h-6 items-center gap-1">
          <input type="radio" name="answer-mode" checked={settings.answerMode === 'speech' && speechSupported}
            disabled={!speechSupported} onChange={() => onChange({ ...settings, answerMode: 'speech' })} />
          Speaking
        </label>
        <label className="flex min-h-6 items-center gap-1">
          <input type="radio" name="answer-mode" checked={settings.answerMode === 'typed' || !speechSupported}
            onChange={() => onChange({ ...settings, answerMode: 'typed' })} />
          Typing
        </label>
      </div>
      {settings.answerMode === 'speech' && speechSupported && (
        <label className="flex min-h-6 items-center gap-2">
          Pause that ends your answer
          <select value={settings.silenceMs} onChange={(e) => onChange({ ...settings, silenceMs: Number(e.target.value) })}
            className="rounded-md border border-slate-500 px-2 py-1 text-sm">
            {SILENCE_CHOICES_MS.map((ms) => <option key={ms} value={ms}>{ms / 1000} s</option>)}
          </select>
        </label>
      )}
    </div>
  )
}

function AnswerForm({ enabled, onSubmit, autoFocus }: {
  enabled: boolean
  onSubmit: (text: string) => boolean
  autoFocus: boolean
}) {
  const box = useRef<HTMLTextAreaElement>(null)
  useFocusOnMount(box, autoFocus)
  const [text, setText] = useState('')
  const trimmed = text.trim()

  function submit(event?: FormEvent) {
    event?.preventDefault()
    if (!enabled || !trimmed) return
    if (onSubmit(trimmed)) {
      setText('')
      box.current?.focus() // the send button is about to be disabled
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) submit()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <label htmlFor="answer" className="text-sm font-medium text-slate-900">Your answer</label>
      {/* Read-only rather than disabled: the focus stays here between turns. */}
      <textarea ref={box} id="answer" aria-describedby="answer-hint" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown}
        maxLength={MAX_ANSWER_CHARS} rows={4} readOnly={!enabled}
        className="rounded-md border border-slate-500 bg-white px-3 py-2 text-sm read-only:bg-slate-100" />
      <div className="flex items-center justify-between text-xs text-slate-600">
        <span id="answer-hint">Ctrl+Enter to send · {text.length}/{MAX_ANSWER_CHARS}</span>
        <button type="submit" disabled={!enabled || !trimmed}
          className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
          Send answer
        </button>
      </div>
    </form>
  )
}

