import { ApiError } from '../api/client'
import { PageHeading } from './PageHeading'

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <p role="status" className="text-sm text-slate-600">
      {label}
    </p>
  )
}

/** Shows why loading failed, with a retry button. */
export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
  return (
    <div role="alert" className="flex flex-col items-start gap-2 rounded-md bg-red-50 px-4 py-3 text-sm text-red-800">
      <p>{message}</p>
      <button type="button" onClick={onRetry} className="font-medium underline">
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
