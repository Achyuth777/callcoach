import { useEffect, useRef, useState } from 'react'
import type { AnswerInfo } from '../responseTiming'
import { AnswerListener, recognitionCtor, type ListenFailure } from './answerListener'

export interface SpokenAnswer {
  /** The browser can recognise speech at all. */
  supported: boolean
  /** The mic is open for an answer. */
  listening: boolean
  /** What has been heard of the current answer. */
  caption: string
  /** "I'm done" was clicked with nothing heard. */
  nothingHeard: boolean
  failure: ListenFailure | null
  /** "I'm done". */
  finish: () => void
  /** Clears a failure after the candidate clicks "Answer by voice" again. */
  clearFailure: () => void
}

/**
 * The mic for spoken answers. It opens each time `active` becomes true (the candidate's turn, the interviewer
 * silent, speech mode on) and hands one answer to `onAnswer`; after that it stays closed until the next turn.
 */
export function useSpokenAnswer(
  active: boolean,
  silenceMs: number,
  onAnswer: (text: string, info: AnswerInfo) => void,
): SpokenAnswer {
  const [caption, setCaption] = useState('')
  const [listening, setListening] = useState(false)
  const [nothingHeard, setNothingHeard] = useState(false)
  const [failure, setFailure] = useState<ListenFailure | null>(null)
  const current = useRef<AnswerListener | null>(null)

  // `onAnswer` must be stable (the live hook memoises its actions), or the mic would reopen on every render.
  useEffect(() => {
    if (!active || failure !== null) return
    const listener = new AnswerListener(recognitionCtor(), {
      onCaption: (text) => {
        setCaption(text)
        setNothingHeard(false)
      },
      onAnswer,
      onNothingHeard: () => setNothingHeard(true),
      onFailure: setFailure,
      onListeningChange: setListening,
    }, { silenceMs })
    current.current = listener
    listener.start()
    return () => {
      listener.stop()
      current.current = null
      setCaption('')
      setNothingHeard(false)
    }
  }, [active, failure, onAnswer, silenceMs])

  return {
    supported: recognitionCtor() !== null,
    listening,
    caption,
    nothingHeard,
    failure,
    finish: () => current.current?.finish(),
    clearFailure: () => setFailure(null),
  }
}
