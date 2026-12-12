import { useState } from 'react'
import { Link } from 'react-router'

const MIN = 1
const MAX = 5
const TICKS = [5, 3, 1]

export interface TrendPoint {
  /** Where clicking the point leads. */
  to: string
  date: string
  detail: string
  value: number
}

interface Props {
  label: string
  /** Oldest first; evenly spaced, because a point is an interview, not a date. */
  points: TrendPoint[]
  format: (value: number) => string
  /** A secondary chart: lower, and left out of the tab order (the table has the same values and links). */
  small?: boolean
}

/** One score over time, on the fixed 1 to 5 scale so that charts can be compared. */
export function TrendChart({ label, points, format, small = false }: Props) {
  const [active, setActive] = useState<number | null>(null)
  const x = (i: number) => ((i + 0.5) / points.length) * 100
  const y = (value: number) => ((MAX - value) / (MAX - MIN)) * 100
  const last = points.length - 1
  const shown = active === null ? null : points[active]
  const crowded = points.length > (small ? 12 : 25)

  return (
    <figure aria-label={label} className="m-0">
      <div className="flex gap-2">
        <div aria-hidden="true" className={`relative w-3 text-xs tabular-nums text-slate-600 ${small ? 'h-24' : 'h-48'}`}>
          {TICKS.map((tick) => (
            <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(tick)}%` }}>{tick}</span>
          ))}
        </div>
        <div className={`relative min-w-0 flex-1 ${small ? 'h-24' : 'h-48'}`} onMouseLeave={() => setActive(null)}>
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            {[1, 2, 3, 4, 5].map((tick) => (
              <line key={tick} x1="0" x2="100" y1={y(tick)} y2={y(tick)} strokeWidth="1" vectorEffect="non-scaling-stroke"
                className="stroke-slate-200" />
            ))}
            {active !== null && (
              <line x1={x(active)} x2={x(active)} y1="0" y2="100" strokeWidth="1" vectorEffect="non-scaling-stroke"
                className="stroke-slate-400" />
            )}
            <polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} fill="none" strokeWidth="2"
              strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="stroke-indigo-600" />
          </svg>
          {points.map((point, i) => (!crowded || i === last || i === active) && (
            <span key={point.to} aria-hidden="true" style={{ left: `${x(i)}%`, top: `${y(point.value)}%` }}
              className={`absolute -translate-1/2 rounded-full bg-indigo-600 ring-2 ring-white ${i === active ? 'size-3' : 'size-2'}`} />
          ))}
          {/* Full-height bands: the pointer only has to be at the right interview, not on the dot. */}
          <div className="absolute inset-0 flex" aria-hidden={small}>
            {points.map((point, i) => (
              <Link key={point.to} to={point.to} tabIndex={small ? -1 : undefined}
                aria-label={`${point.date}: ${format(point.value)} out of 5. ${point.detail}. Open the report`}
                onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}
                onKeyDown={(e) => e.key === 'Escape' && setActive(null)}
                className="min-w-0 flex-1 rounded" />
            ))}
          </div>
          {shown && active !== null && (
            <div aria-hidden="true"
              style={{
                ...(x(active) <= 50 ? { left: `${x(active)}%` } : { right: `${100 - x(active)}%` }),
                // On the side of the plot with room, so that it does not cover the point.
                ...(shown.value >= 3 ? { bottom: 0 } : { top: 0 }),
              }}
              className="pointer-events-none absolute z-10 mx-2 w-max max-w-48 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 shadow-md">
              <p className="text-sm font-semibold text-slate-900">{format(shown.value)}</p>
              <p>{shown.date}</p>
              <p className="break-words">{shown.detail}</p>
            </div>
          )}
        </div>
      </div>
      {points.length > 1 && (
        <div aria-hidden="true" className="mt-2 flex justify-between pl-5 text-xs text-slate-600">
          <span>{points[0].date}</span>
          <span>{points[last].date}</span>
        </div>
      )}
    </figure>
  )
}
