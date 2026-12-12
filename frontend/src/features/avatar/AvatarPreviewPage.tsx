import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { AvatarController } from './avatarController'
import type { BehaviourPhase } from './behaviourController'

const AvatarStage = lazy(() => import('./code/AvatarStage'))

const SAMPLE =
  'Thanks for joining me today. Could you walk me through a project you are proud of, and the hardest problem you solved in it?'

const PHASES: BehaviourPhase[] = ['idle', 'speaking', 'listening', 'thinking']

/** Development only (/dev/avatar): try the avatar's phases, voice and lip sync without an interview. */
export function AvatarPreviewPage() {
  const [avatarKey, setAvatarKey] = useState('alex')
  const [reduced, setReduced] = useState(false)
  const [phase, setPhase] = useState<BehaviourPhase>('idle')
  const [fps, setFps] = useState<number | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const style = avatarKey === 'priya' ? 'demanding' : 'friendly'
  const controller = useMemo(() => new AvatarController({ style, reducedMotion: false }), [style])

  useEffect(() => () => controller.stop(), [controller])
  useEffect(() => controller.setReducedMotion(reduced, performance.now()), [controller, reduced])

  function go(next: BehaviourPhase, greeting = false) {
    setPhase(next)
    controller.setPhase(next, performance.now(), { greeting })
  }

  function speak(greeting: boolean) {
    const synth = window.speechSynthesis
    go('speaking', greeting)
    if (!synth) {
      controller.sentence(SAMPLE, performance.now())
      return
    }
    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(SAMPLE)
    utterance.onstart = () => controller.sentence(SAMPLE, performance.now())
    utterance.onboundary = (e) => {
      if (e.name !== 'word') return
      const word = SAMPLE.slice(e.charIndex).match(/^\s*(\S+)/)?.[1]
      if (word) controller.word(word, performance.now())
    }
    utterance.onend = utterance.onerror = () => {
      controller.silence()
      go('listening')
    }
    synth.speak(utterance)
  }

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold">Avatar preview</h1>
      <p className="text-sm text-slate-600">
        Development page: phases, gestures and lip sync of the code-built interviewer.
      </p>
      <div className="aspect-video w-full max-w-2xl overflow-hidden rounded-lg border border-slate-300 bg-slate-200">
        {unavailable ? (
          <p className="p-4">3D is not available in this browser.</p>
        ) : (
          <Suspense fallback={<p className="p-4">Loading the interviewer…</p>}>
            <AvatarStage
              controller={controller}
              avatarKey={avatarKey}
              label={`Interviewer, ${phase}`}
              onUnavailable={() => setUnavailable(true)}
              onFps={setFps}
            />
          </Suspense>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {PHASES.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => go(p)}
            aria-pressed={phase === p}
            className="rounded border border-slate-400 px-3 py-1 aria-pressed:bg-slate-800 aria-pressed:text-white"
          >
            {p}
          </button>
        ))}
        <button type="button" onClick={() => speak(true)} className="rounded bg-blue-700 px-3 py-1 text-white">
          Greet
        </button>
        <button type="button" onClick={() => speak(false)} className="rounded bg-blue-700 px-3 py-1 text-white">
          Ask a question
        </button>
        <button
          type="button"
          onClick={() => controller.candidateHeard(performance.now())}
          className="rounded border border-slate-400 px-3 py-1"
        >
          Candidate talks
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label>
          Persona{' '}
          <select value={avatarKey} onChange={(e) => setAvatarKey(e.target.value)} className="rounded border px-1">
            <option value="alex">Alex (friendly)</option>
            <option value="priya">Priya (demanding)</option>
          </select>
        </label>
        <label>
          <input type="checkbox" checked={reduced} onChange={(e) => setReduced(e.target.checked)} /> Reduced motion
        </label>
        <span aria-live="off">{fps === null ? '' : `${fps} fps`}</span>
      </div>
    </section>
  )
}
