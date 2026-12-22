import { ApiError } from '../api/client'
import { PageHeading } from './PageHeading'
import { PILL_PRIMARY } from './studio'

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <p role="status" className="py-8 text-sm text-charcoal">
      {label}
    </p>
  )
}

/** Shows why loading failed, with a retry button. */
export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-card border border-vivid-orange/30 bg-white p-5 text-sm text-ink shadow-float">
      <p>{message}</p>
      <button type="button" onClick={onRetry} className={PILL_PRIMARY}>
        Try again
      </button>
    </div>
  )
}

/** The same when the whole page failed to load, so that it still has a heading and a title. */
export function PageError(props: { error: unknown; onRetry: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <PageHeading title="This page could not be loaded" />
      <LoadError {...props} />
    </div>
  )
}
