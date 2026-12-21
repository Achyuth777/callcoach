import { lazy, Suspense, useState } from 'react'
import { Waveform } from '../../components/Waveform'
import type { AvatarController } from '../avatar/avatarController'
import { webglAvailable } from '../avatar/webgl'
import type { TurnPhase } from './turnPhase'

// three.js loads only when the room shows the interviewer.
const AvatarStage = lazy(() => import('../avatar/glb/GlbStage'))

const PILLS: Record<TurnPhase, [string, string]> = {
  speaking: ['Speaking', 'bg-vivid-amber text-ink'],
  thinking: ['Thinking', 'bg-vivid-amber text-ink'],
  listening: ['Listening', 'bg-[#0e6a08] text-white'],
  'your-turn': ['Your turn', 'bg-[#0e6a08] text-white'],
  paused: ['Paused', 'bg-ink/80 text-white'],
  waiting: ['Ready', 'bg-ink/80 text-white'],
}

const GLASS = 'border border-white/15 bg-ink/75 backdrop-blur-md'

interface InterviewerPanelProps {
  controller: AvatarController
  avatarKey: string
  name: string
  style: string
  /** The animated interviewer; the candidate can turn it off. */
  show: boolean
  phase: TurnPhase
  /** Someone is talking right now, and motion is wanted. */
  waving: boolean
  micOpen: boolean
  typing: boolean
}

/**
 * The stage of the call: the interviewer, with their name, whose turn it is, and the candidate's own audio-only tile.
 * There is no camera anywhere. Without WebGL the room carries on with voice and text.
 */
export function InterviewerPanel({ controller, avatarKey, name, style, show, phase, waving, micOpen, typing }: InterviewerPanelProps) {
  const [supported] = useState(webglAvailable)
  const [failed, setFailed] = useState(false)
  const [pill, pillClass] = PILLS[phase]
  const animated = show && supported && !failed

  return (
    <div className="relative aspect-4/3 w-full overflow-hidden rounded-[1.75rem] border border-white/10 bg-ink shadow-[0_30px_80px_rgb(0_0_0/0.45)] sm:aspect-video lg:aspect-auto lg:min-h-0 lg:flex-1">
      {animated ? (
        <div className="absolute inset-0">
          <Suspense fallback={<div className="h-full w-full animate-pulse bg-white/5" />}>
            <AvatarStage controller={controller} avatarKey={avatarKey} label={`${name}, your interviewer`}
              onUnavailable={() => setFailed(true)} />
          </Suspense>
        </div>
      ) : (
        <div className="hero-light absolute inset-0 grid content-center justify-items-center gap-4 px-6 text-center">
          <span aria-hidden="true" className="grid size-24 place-items-center rounded-full bg-vivid-amber font-display text-4xl font-semibold text-ink">
            {name.charAt(0)}
          </span>
          {show && (
            <p className={`max-w-sm rounded-2xl px-4 py-3 text-sm ${GLASS}`}>
              The animated interviewer can't be shown in this browser. The interview works the same with voice and text.
            </p>
          )}
        </div>
      )}

      <p className={`absolute top-3 left-3 rounded-full px-4 py-2 text-sm ${GLASS}`}>
        <span className="font-display font-semibold">{name}</span>
        <span className="text-silver max-sm:hidden"> · {style} interviewer</span>
      </p>
      {/* The turn indicator beside the stage says this in full to screen readers. */}
      <p aria-hidden="true" className={`absolute top-3 right-3 flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${pillClass}`}>
        <span className="size-2 rounded-full bg-current" />{pill}
      </p>

      <Waveform key={phase} speaking={waving} repeat={Infinity} bars={36}
        className={`pointer-events-none absolute bottom-4 left-4 h-10 w-[45%] justify-between overflow-hidden text-vivid-amber ${waving ? '' : 'opacity-30'}`} />

      <div className={`absolute right-3 bottom-3 flex items-center gap-2 rounded-2xl border bg-ink/80 px-4 py-2 text-sm backdrop-blur-md ${micOpen ? 'border-vivid-green' : 'border-white/15'}`}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
          className={`size-5 ${micOpen ? 'text-vivid-green' : 'text-silver'}`}>
          <path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3" />
          {!micOpen && <path d="M4 4l16 16" />}
        </svg>
        <span className="font-semibold">You</span>
        <span className="text-silver">{typing ? 'typing' : micOpen ? 'mic on' : 'mic off'}</span>
      </div>
    </div>
  )
}
