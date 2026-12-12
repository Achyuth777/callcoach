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
      <legend className="mb-1 text-sm font-medium text-slate-800">{legend}</legend>
      <div className={`grid gap-2 ${columns === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'sm:grid-cols-2'}`}>
        {options.map((option) => {
          const checked = option.value === value
          return (
            <label
              key={String(option.value)}
              className={`flex cursor-pointer flex-col rounded-lg border bg-white px-3 py-2 text-sm shadow-sm has-focus-visible:ring-2 has-focus-visible:ring-indigo-600 has-focus-visible:ring-offset-2 ${
                checked ? 'border-indigo-600 ring-1 ring-indigo-600' : 'border-slate-300 hover:border-slate-400'
              }`}
            >
              <span className="flex items-center gap-2 font-medium text-slate-900">
                <input
                  type="radio"
                  name={name}
                  checked={checked}
                  onChange={() => onChange(option.value)}
                  className="accent-indigo-600"
                />
                {option.label}
              </span>
              {option.description && <span className="mt-1 text-xs text-slate-600">{option.description}</span>}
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
