import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { LiveConnection, ticketedUrl } from './liveConnection'
import { clockRuns, initialLiveState, liveReducer } from './liveState'
import { MAX_ANSWER_CHARS, type ClientMessage, type ServerMessage } from './protocol'
import { ResponseTimer, type AnswerInfo, type TurnTiming } from './responseTiming'
import { InterviewerVoice, type VoiceFailure } from './voice/interviewerVoice'

export interface VoiceOptions {
  enabled: boolean
  voice: SpeechSynthesisVoice | null
}

/** Follows what the voice is saying, for the avatar's lip sync. Times are taken by the observer itself. */
export interface SpeechObserver {
  sentence(text: string): void
  word(word: string): void
  /** The voice stopped: the turn finished, was cancelled or failed. */
  silence(): void
}

/** An answer the server has not confirmed: a dead connection accepts messages that never arrive. */
interface UnconfirmedAnswer {
  message: ClientMessage
  /** How many answers the server had before this one. */
  answersBefore: number
}

/**
 * Connects the page to the interview's live session. Interviewer turns are spoken with the browser voice as they
 * stream in; `playback.finished` goes to the server once a turn has been spoken (or at once when the voice is off
 * or unavailable, so the interview goes on with captions).
 */
export function useLiveInterview(
  interviewId: string,
  voiceOptions: VoiceOptions = { enabled: false, voice: null },
  speech?: SpeechObserver,
) {
  const [state, dispatch] = useReducer(liveReducer, initialLiveState)
  const [voiceFailure, setVoiceFailure] = useState<VoiceFailure | null>(null)
  const [voiceBusy, setVoiceBusy] = useState(false)
  const [timings, setTimings] = useState<TurnTiming[]>([])
  const [timer] = useState(() => new ResponseTimer())
  const connection = useRef<LiveConnection | null>(null)
  const voice = useRef<InterviewerVoice | null>(null)
  const unconfirmed = useRef<UnconfirmedAnswer | null>(null)
  const answersSaved = useRef(0)
  const observer = useRef(speech)
  useEffect(() => {
    observer.current = speech
  }, [speech])

  useEffect(() => {
    const record = (timing: TurnTiming | null) => {
      if (!timing) return
      setTimings((previous) => [...previous.slice(-19), timing])
    }
    const speaker = new InterviewerVoice(globalThis.speechSynthesis ?? null, {
      onTurnSpoken: (turnId) => live.send({ type: 'playback.finished', turnId }),
      onFailure: (failure) => {
        setVoiceFailure(failure)
        observer.current?.silence()
      },
      onBusyChange: (busy) => {
        setVoiceBusy(busy)
        if (!busy) observer.current?.silence()
      },
      onSpeechStart: () => record(timer.voiceStarted()),
      onSentenceStart: (_turnId, text) => observer.current?.sentence(text),
      onWord: ({ word }) => observer.current?.word(word),
    })
    const live = new LiveConnection(() => ticketedUrl(interviewId), {
      onStatus: (status) => dispatch({ kind: 'connection', status }),
      onMessage: (message) => {
        dispatch({ kind: 'server', message })
        routeToVoice(speaker, message)
        if (message.type === 'transcript.final') {
          answersSaved.current++
          unconfirmed.current = null
        } else if (message.type === 'session.snapshot') {
          answersSaved.current = message.turns.filter((t) => t.speaker === 'CANDIDATE').length
          const answer = unconfirmed.current
          if (answer && answersSaved.current > answer.answersBefore) unconfirmed.current = null
          else if (answer && message.state === 'LISTENING') {
            live.send(answer.message)
            timer.reset() // the time without a connection is not a response time
          }
        }
        if (message.type === 'transcript.final') timer.confirmed()
        else if (message.type === 'interviewer.text') {
          timer.firstText()
          if (!speaker.speaking) record(timer.textOnly())
        } else if (message.type === 'error' || (message.type === 'state' && message.value === 'PAUSED')) timer.reset()
      },
    })
    voice.current = speaker
    connection.current = live
    live.open()
    return () => {
      speaker.cancel()
      live.close()
      voice.current = null
      connection.current = null
      unconfirmed.current = null
    }
  }, [interviewId, timer])

  useEffect(() => {
    const speaker = voice.current
    if (!speaker) return
    speaker.setVoice(voiceOptions.voice)
    speaker.setEnabled(voiceOptions.enabled)
    // Turning the voice off also clears any "voice failed" notice; turning it on shows why it can't speak.
    setVoiceFailure(voiceOptions.enabled ? speaker.failureReason : null)
  }, [voiceOptions.enabled, voiceOptions.voice])

  const running = clockRuns(state)
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => dispatch({ kind: 'tick' }), 1000)
    return () => clearInterval(timer)
  }, [running])

  const actions = useMemo(() => {
    const send = (message: ClientMessage) => {
      const sent = connection.current?.send(message) ?? false
      dispatch({ kind: sent ? 'sent' : 'not-sent' })
      return sent
    }
    const keepUntilConfirmed = (message: ClientMessage) => {
      unconfirmed.current = { message, answersBefore: answersSaved.current }
    }
    return {
      start: (voiceMode: 'speech' | 'typed') => send({ type: 'session.start', voiceMode }),
      /** False when not connected: the text stays in the answer box. */
      answer: (text: string) => {
        const message: ClientMessage = { type: 'answer.text', text }
        const sent = send(message)
        if (sent) {
          keepUntilConfirmed(message)
          timer.answerSent({ endedBy: 'typed', detectMs: 0, recognitionMs: 0 })
        }
        return sent
      },
      spokenAnswer: (text: string, info: AnswerInfo) => {
        // The timing covers the whole answer, so it would be wrong for a cut one.
        const timing = text.length <= MAX_ANSWER_CHARS && info.speech ? { timing: info.speech } : {}
        const message: ClientMessage = { type: 'turn.final', text: text.slice(0, MAX_ANSWER_CHARS), ...timing }
        keepUntilConfirmed(message) // before sending: if the connection has just dropped, it goes out after the reconnect
        if (!connection.current?.send(message)) return
        dispatch({ kind: 'sent' })
        timer.answerSent(info)
      },
      repeat: () => send({ type: 'question.repeat' }),
      retry: () => send({ type: 'reply.retry' }),
      pause: () => send({ type: 'session.pause' }),
      resume: () => send({ type: 'session.resume' }),
      end: () => send({ type: 'session.end' }),
      /** Called from a click: browsers allow speech after a user gesture. */
      retryVoice: () => {
        voice.current?.retry()
        setVoiceFailure(null)
      },
    }
  }, [timer])

  return { state, voiceFailure, voiceBusy, timings, ...actions }
}

function routeToVoice(speaker: InterviewerVoice, message: ServerMessage): void {
  switch (message.type) {
    case 'interviewer.text':
      speaker.append(message.turnId, message.delta)
      break
    case 'interviewer.text_end':
      speaker.end(message.turnId)
      break
    case 'session.snapshot': {
      // Contract: attaching while the interviewer speaks means "speak the current turn again".
      const last = message.turns[message.turns.length - 1]
      if (message.state === 'INTERVIEWER_SPEAKING' && last?.speaker === 'INTERVIEWER') {
        speaker.speakWhole(last.turnId, last.text)
      } else if (last?.streaming) {
        speaker.catchUp(last.turnId, last.text)
      } else if (message.state !== 'THINKING') {
        speaker.cancel()
      }
      break
    }
    case 'state':
      if (message.value === 'PAUSED' || message.value === 'ENDED') speaker.cancel()
      break
    case 'session.ended':
      speaker.cancel()
      break
    default:
      break
  }
}
