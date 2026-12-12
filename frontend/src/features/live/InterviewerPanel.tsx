import { lazy, Suspense, useState } from 'react'
import type { AvatarController } from '../avatar/avatarController'
import { webglAvailable } from '../avatar/webgl'

// three.js loads only when the room shows the interviewer.
const AvatarStage = lazy(() => import('../avatar/code/AvatarStage'))

interface InterviewerPanelProps {
  controller: AvatarController
  avatarKey: string
  name: string
}

/** The animated interviewer above the conversation. Without WebGL the room carries on with voice and text. */
export function InterviewerPanel({ controller, avatarKey, name }: InterviewerPanelProps) {
  const [supported] = useState(webglAvailable)
  const [failed, setFailed] = useState(false)

  if (!supported || failed) {
    return (
      <p className="rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-700">
        The animated interviewer can't be shown in this browser. The interview works the same with voice and text.
      </p>
    )
  }
  const placeholder = <div className="h-full w-full animate-pulse bg-slate-200" />
  return (
    <div className="mx-auto aspect-video w-full max-w-3xl overflow-hidden rounded-xl border border-slate-200 bg-slate-200 shadow-sm max-h-[42vh]">
      <Suspense fallback={placeholder}>
        <AvatarStage controller={controller} avatarKey={avatarKey} label={`${name}, your interviewer`}
          onUnavailable={() => setFailed(true)} />
      </Suspense>
    </div>
  )
}
