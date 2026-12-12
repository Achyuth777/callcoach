import { useCallback, useEffect, useState } from 'react'

export type Resource<T> =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'ready'; data: T }

type Settled<T> = { key: string; version: number; result: Resource<T> }

/**
 * Loads data for a page. `key` names what is loaded: when it changes (another id, filter or page) the data is
 * fetched again and stale answers are ignored. `reload()` fetches the same key again.
 */
export function useResource<T>(key: string, load: () => Promise<T>): { resource: Resource<T>; reload: () => void } {
  const [version, setVersion] = useState(0)
  const [settled, setSettled] = useState<Settled<T> | null>(null)

  useEffect(() => {
    let active = true
    load().then(
      (data) => active && setSettled({ key, version, result: { status: 'ready', data } }),
      (error: unknown) => active && setSettled({ key, version, result: { status: 'error', error } }),
    )
    return () => {
      active = false
    }
    // `key` identifies what `load` fetches; a new function identity on each render must not refetch.
  }, [key, version]) // eslint-disable-line react-hooks/exhaustive-deps

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  const current = settled && settled.key === key && settled.version === version
  return { resource: current ? settled.result : { status: 'loading' }, reload }
}
