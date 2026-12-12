import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../../api/client'
import { getEvaluation, type Evaluation } from './reportApi'

export const POLL_MS = 2000
/** While the report waits for the AI quota to reset, hours away. */
export const WAITING_POLL_MS = 60_000
/** The target is a report within 60 s (FR-45); after that the page says it is taking longer. */
export const SLOW_AFTER_MS = 60_000

export type EvaluationState =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  /** No report: the interview has not ended, or it ended before reports existed. */
  | { status: 'none' }
  | { status: 'ready'; evaluation: Evaluation; slow: boolean }

const inProgress = (evaluation: Evaluation) => evaluation.status === 'PENDING' || evaluation.status === 'RUNNING'

/** Loads an interview's evaluation and keeps asking until it is final. A failed check while waiting is tried again. */
export function useEvaluation(interviewId: string): { state: EvaluationState; reload: () => void } {
  const [version, setVersion] = useState(0)
  const [settled, setSettled] = useState<{ key: string; state: EvaluationState } | null>(null)
  const key = `${interviewId}:${version}`

  useEffect(() => {
    let active = true
    let waiting = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const startedAt = Date.now()
    const settle = (state: EvaluationState) => active && setSettled({ key, state })
    const pollAgain = (delay = POLL_MS) => {
      if (active) timer = setTimeout(check, delay)
    }

    async function check() {
      try {
        const evaluation = await getEvaluation(interviewId)
        waiting = inProgress(evaluation)
        settle({ status: 'ready', evaluation, slow: waiting && Date.now() - startedAt >= SLOW_AFTER_MS })
        if (waiting) pollAgain(evaluation.waitingUntil ? WAITING_POLL_MS : POLL_MS)
      } catch (error) {
        const answered = error instanceof ApiError && error.status >= 400 && error.status < 500
        if (waiting && !answered) pollAgain()
        else if (error instanceof ApiError && error.status === 404) settle({ status: 'none' })
        else settle({ status: 'error', error })
      }
    }
    void check()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [interviewId, key])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { state: settled?.key === key ? settled.state : { status: 'loading' }, reload }
}
