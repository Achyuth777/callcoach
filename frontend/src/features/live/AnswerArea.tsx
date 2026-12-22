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
  /** The candidate just switched: the focus moves to the new way of answering. */
  switched: boolean
}) {
  const { mode, yourTurn, spoken, showCaption, onTyped, onModeChange: change, switched } = props
  const link = 'py-0.5 text-sm font-medium text-white underline disabled:opacity-50'
  if (mode === 'speech') {
    return (
      <section aria-label="Your answer" className="flex flex-col gap-3">
        <div className="min-h-16 rounded-2xl rounded-tr-md bg-white px-4 py-3 text-sm text-ink">
          <span className="block text-xs font-medium text-charcoal">
            {spoken.listening ? 'You (listening…)' : 'You'}
          </span>
          {showCaption && spoken.caption
            ? spoken.caption
            : <span className="text-charcoal">{spoken.listening ? (spoken.caption ? 'Hearing you…' : 'Speak your answer.') : ' '}</span>}
        </div>
        {spoken.nothingHeard && (
          <p role="alert" className="text-sm text-amber-200">I didn't catch anything. Speak your answer, or type it instead.</p>
        )}
        <button type="button" className={`self-start ${link}`} onClick={() => change('typed')}>Type instead</button>
      </section>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <AnswerForm enabled={yourTurn} onSubmit={onTyped} autoFocus={switched} initialText={spoken.draft} />
      {spoken.supported && (
        <button type="button" className={`self-start ${link}`} onClick={() => change('speech')}>
          Answer by voice
        </button>
      )}
    </div>
  )
}

/** The dock's main button while answering by voice. Never really disabled between turns, so that the keyboard focus can stay on it for the whole interview. */
export function DoneButton({ listening, onClick, autoFocus }: { listening: boolean; onClick: () => void; autoFocus: boolean }) {
  const button = useRef<HTMLButtonElement>(null)
  useFocusOnMount(button, autoFocus)
  return (
    <button ref={button} type="button" aria-disabled={!listening} onClick={() => listening && onClick()}
      className="rounded-full bg-white px-7 py-3 text-sm font-semibold text-ink hover:bg-mist aria-disabled:cursor-default aria-disabled:opacity-50">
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
  return <p role={failure === 'unsupported' ? 'note' : 'alert'} className="rounded-2xl border border-vivid-amber/40 bg-vivid-amber/10 px-4 py-3 text-sm text-amber-100">{MIC_NOTICES[failure]}</p>
}

/** Chosen before starting: answer by voice or by typing. */
export function AnswerModeControls({ settings, onChange, speechSupported }: {
  settings: VoiceSettings
  onChange: (next: VoiceSettings) => void
  speechSupported: boolean
}) {
  const pill = 'flex min-h-6 items-center gap-2 rounded-full border border-white/25 bg-white/5 px-4 py-2'
  return (
    <div role="radiogroup" aria-labelledby="answer-mode-label" className="flex flex-wrap items-center gap-2 text-sm">
      <span id="answer-mode-label">Answer by</span>
      <label className={pill}>
        <input type="radio" name="answer-mode" checked={settings.answerMode === 'speech' && speechSupported}
          disabled={!speechSupported} onChange={() => onChange({ ...settings, answerMode: 'speech' })} />
        Speaking
      </label>
      <label className={pill}>
        <input type="radio" name="answer-mode" checked={settings.answerMode === 'typed' || !speechSupported}
          onChange={() => onChange({ ...settings, answerMode: 'typed' })} />
        Typing
      </label>
    </div>
  )
}

/** How long a pause ends a spoken answer (FR-21). */
export function PauseSetting({ settings, onChange }: { settings: VoiceSettings; onChange: (next: VoiceSettings) => void }) {
  return (
    <label className="flex min-h-6 items-center justify-between gap-2">
      Pause that ends your answer
      <select value={settings.silenceMs} onChange={(e) => onChange({ ...settings, silenceMs: Number(e.target.value) })}
        className="rounded-lg border border-white/30 bg-ink px-2 py-1 text-sm">
        {SILENCE_CHOICES_MS.map((ms) => <option key={ms} value={ms}>{ms / 1000} s</option>)}
      </select>
    </label>
  )
}

function AnswerForm({ enabled, onSubmit, autoFocus, initialText }: {
  enabled: boolean
  onSubmit: (text: string) => boolean
  autoFocus: boolean
  /** What was said before switching to typing, or before the microphone stopped working. */
  initialText: string
}) {
  const box = useRef<HTMLTextAreaElement>(null)
  useFocusOnMount(box, autoFocus)
  const [text, setText] = useState(() => initialText.slice(0, MAX_ANSWER_CHARS))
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
      <label htmlFor="answer" className="text-sm font-medium text-white">Your answer</label>
      {/* Read-only rather than disabled: the focus stays here between turns. */}
      <textarea ref={box} id="answer" aria-describedby="answer-hint" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKeyDown}
        maxLength={MAX_ANSWER_CHARS} rows={4} readOnly={!enabled}
        className="rounded-2xl border border-white/30 bg-white/10 px-4 py-3 text-sm text-white read-only:border-white/15 read-only:bg-white/5" />
      <div className="flex items-center justify-between gap-2 text-xs text-silver">
        <span id="answer-hint">Ctrl+Enter to send · {text.length}/{MAX_ANSWER_CHARS}</span>
        <button type="submit" disabled={!enabled || !trimmed}
          className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-ink hover:bg-mist disabled:opacity-50">
          Send answer
        </button>
      </div>
    </form>
  )
}

