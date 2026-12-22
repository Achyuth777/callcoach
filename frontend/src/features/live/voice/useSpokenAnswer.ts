import { useEffect, useRef, useState } from 'react'
import type { AnswerInfo } from '../responseTiming'
import { AnswerListener, recognitionCtor, type ListenFailure } from './answerListener'

export interface SpokenAnswer {
  /** The browser can recognise speech at all. */
  supported: boolean
  /** The mic is open for an answer. */
  listening: boolean
  /** What has been heard of this turn's answer. */
  caption: string
  /** The same while the answer is unfinished, for the candidate to finish by typing. */
  draft: string
  /** "I'm done" was clicked with nothing heard. */
  nothingHeard: boolean
  failure: ListenFailure | null
  /** "I'm done". */
  finish: () => void
  /** Clears a failure after the candidate clicks "Answer by voice" again. */
  clearFailure: () => void
}

interface Heard {
  turn: string
  text: string
  /** The answer is complete and was handed over. */
  answered: boolean
}

/**
 * The mic for spoken answers. It is open while `active` (the interviewer silent, speech mode on, connected) and hands
 * over one answer per `turn`. What was heard is kept for the whole turn, so an answer goes on where it was when
 * the mic closes in between: a dropped connection, a pause, a changed setting.
 *
 * @param turn names the candidate's turn; null when it is not theirs
 */
export function useSpokenAnswer(
  active: boolean,
  turn: string | null,
  silenceMs: number,
  onAnswer: (text: string, info: AnswerInfo) => void,
): SpokenAnswer {
  const [heard, setHeard] = useState<Heard | null>(null)
  /** The same as `heard`, for the effect to read without reopening the mic at every word. */
  const kept = useRef<Heard | null>(null)
  const [listening, setListening] = useState(false)
  const [nothingHeard, setNothingHeard] = useState(false)
  const [failure, setFailure] = useState<ListenFailure | null>(null)
  const current = useRef<AnswerListener | null>(null)

  useEffect(() => () => {
    kept.current = null
    setHeard(null)
  }, [turn])

  // `onAnswer` must be stable (the live hook memoises its actions), or the mic would reopen on every render.
  useEffect(() => {
    if (!active || turn === null || failure !== null || kept.current?.answered) return
    const keep = (text: string, answered: boolean) => {
      kept.current = { turn, text, answered }
      setHeard(kept.current)
    }
    const listener = new AnswerListener(recognitionCtor(), {
      onCaption: (text) => {
        keep(text, false)
        setNothingHeard(false)
      },
      onAnswer: (text, info) => {
        keep(text, true)
        onAnswer(text, info)
      },
      onNothingHeard: () => setNothingHeard(true),
      onFailure: setFailure,
      onListeningChange: setListening,
    }, { silenceMs })
    current.current = listener
    listener.start(kept.current?.text)
    return () => {
      listener.stop()
      current.current = null
      setNothingHeard(false)
    }
  }, [active, turn, failure, onAnswer, silenceMs])

  const caption = heard !== null && heard.turn === turn ? heard.text : ''
  return {
    supported: recognitionCtor() !== null,
    listening,
    caption,
    draft: heard?.answered ? '' : caption,
    nothingHeard,
    failure,
    finish: () => current.current?.finish(),
    clearFailure: () => setFailure(null),
  }
}
