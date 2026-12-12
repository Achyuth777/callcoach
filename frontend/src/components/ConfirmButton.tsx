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
}

/**
 * A destructive action in two steps. The focus follows the buttons as they replace each other, starting on the safe
 * one, and Escape goes back.
 */
export function ConfirmButton({ label, question, confirmLabel, cancelLabel = 'Cancel', onConfirm, disabled, className = '' }: Props) {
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
        className={`rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 ${className}`}>
        {label}
      </button>
    )
  }
  return (
    <div role="group" aria-label={question} className={`flex flex-wrap items-center gap-2 text-sm text-slate-900 ${className}`}
      onKeyDown={(event: KeyboardEvent) => event.key === 'Escape' && show(false)}>
      <span aria-hidden="true">{question}</span>
      <button type="button" disabled={disabled} onClick={onConfirm}
        className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60">
        {confirmLabel}
      </button>
      <button ref={cancel} type="button" onClick={() => show(false)}
        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
        {cancelLabel}
      </button>
    </div>
  )
}
