import { useRef, useState, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'

interface Props {
  label: string
  /** Asked before the action; also names the group of two buttons for screen readers. */
  question: string
  confirmLabel: string
  cancelLabel?: string
  onConfirm: () => void
  disabled?: boolean
  className?: string
  /** `call` for the dark control dock of the live room. */
  tone?: 'page' | 'call'
}

const TONES = {
  page: {
    trigger: 'rounded-full border border-red-300 bg-white px-5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50',
    group: 'text-ink',
    confirm: 'rounded-full bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60',
    cancel: 'rounded-full border border-ink/20 bg-white px-5 py-2.5 text-sm text-ink hover:bg-mist',
  },
  call: {
    trigger: 'rounded-full bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50',
    group: 'justify-center text-white',
    confirm: 'rounded-full bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60',
    cancel: 'rounded-full border border-white/25 bg-white/5 px-5 py-3 text-sm text-white hover:bg-white/15',
  },
}

/**
 * A destructive action in two steps. The focus follows the buttons as they replace each other, starting on the safe
 * one, and Escape goes back.
 */
export function ConfirmButton({ label, question, confirmLabel, cancelLabel = 'Cancel', onConfirm, disabled, className = '', tone = 'page' }: Props) {
  const styles = TONES[tone]
  const [confirming, setConfirming] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)

  function show(next: boolean) {
    flushSync(() => setConfirming(next)) // the button to focus has to exist
    ;(next ? cancel : trigger).current?.focus()
  }

  if (!confirming) {
    return (
      <button key="trigger" ref={trigger} type="button" disabled={disabled} onClick={() => show(true)}
        className={`${styles.trigger} ${className}`}>
        {label}
      </button>
    )
  }
  return (
    <div role="group" aria-label={question} className={`flex flex-wrap items-center gap-2 text-sm ${styles.group} ${className}`}
      onKeyDown={(event: KeyboardEvent) => event.key === 'Escape' && show(false)}>
      <span aria-hidden="true">{question}</span>
      <button type="button" disabled={disabled} onClick={onConfirm}
        className={styles.confirm}>
        {confirmLabel}
      </button>
      <button ref={cancel} type="button" onClick={() => show(false)}
        className={styles.cancel}>
        {cancelLabel}
      </button>
    </div>
  )
}
