import { useId } from 'react'

export type RadioOption<T extends string | number> = { value: T; label: string; description?: string }

type Props<T extends string | number> = {
  legend: string
  options: RadioOption<T>[]
  value: T
  onChange: (value: T) => void
  error?: string
  columns?: 2 | 4
}

/** A labelled group of radio buttons drawn as selectable cards. */
export function RadioGroup<T extends string | number>({ legend, options, value, onChange, error, columns = 2 }: Props<T>) {
  const name = useId()
  const errorId = `${name}-error`
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? errorId : undefined}>
      <legend className="mb-1 text-sm font-medium text-ink">{legend}</legend>
      <div className={`grid gap-2 ${columns === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'sm:grid-cols-2'}`}>
        {options.map((option) => {
          const checked = option.value === value
          return (
            <label
              key={String(option.value)}
              className={`flex cursor-pointer flex-col rounded-card border bg-white px-4 py-3 text-sm has-focus-visible:ring-2 has-focus-visible:ring-ink has-focus-visible:ring-offset-2 ${
                checked
                  ? 'border-ink bg-[radial-gradient(90%_130%_at_100%_0%,rgb(255_76_0/0.12),transparent_60%)] shadow-float'
                  : 'border-mist hover:border-silver'
              }`}
            >
              <span className="flex items-center gap-2 font-medium text-ink">
                <input
                  type="radio"
                  name={name}
                  checked={checked}
                  onChange={() => onChange(option.value)}
                  className="accent-vivid-orange"
                />
                {option.label}
              </span>
              {option.description && <span className="mt-1 text-xs text-charcoal">{option.description}</span>}
            </label>
          )
        })}
      </div>
      {error && (
        <p id={errorId} className="text-xs text-red-600">
          {error}
        </p>
      )}
    </fieldset>
  )
}
