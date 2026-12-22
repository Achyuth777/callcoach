import { useId, type InputHTMLAttributes } from 'react'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'onChange'> & {
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
  error?: string
}

/** Labelled text input with an optional hint and a field error linked for screen readers. */
export function TextField({ label, value, onChange, hint, error, ...inputProps }: Props) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`rounded-xl border bg-white px-4 py-3 text-ink focus:border-ink ${
          error ? 'border-red-600' : 'border-silver'
        }`}
        {...inputProps}
      />
      {hint && (
        <p id={hintId} className="text-xs text-charcoal">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}
