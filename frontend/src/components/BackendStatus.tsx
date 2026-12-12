import { useEffect, useState } from 'react'
import { fetchBackendHealth, type BackendHealth } from '../api/health'

type Status = BackendHealth | 'checking'

const LABELS: Record<Status, string> = {
  checking: 'Checking backend…',
  up: 'Backend is up',
  down: 'Backend is running but unhealthy (check the database)',
  unreachable: 'Backend is unreachable',
}

const DOT_COLORS: Record<Status, string> = {
  checking: 'bg-slate-400',
  up: 'bg-emerald-500',
  down: 'bg-amber-500',
  unreachable: 'bg-red-500',
}

export function BackendStatus() {
  const [status, setStatus] = useState<Status>('checking')

  useEffect(() => {
    const controller = new AbortController()
    fetchBackendHealth(controller.signal)
      .then(setStatus)
      .catch(() => {
        // Aborted on unmount: nothing to update.
      })
    return () => controller.abort()
  }, [])

  return (
    <p role="status" className="inline-flex items-center gap-2 text-sm text-slate-700">
      <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${DOT_COLORS[status]}`} />
      {LABELS[status]}
    </p>
  )
}
