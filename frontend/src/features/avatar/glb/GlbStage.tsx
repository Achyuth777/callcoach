import { Canvas, useFrame } from '@react-three/fiber'
import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three'
import { photo } from '../../landing/photos'
import type { AvatarController } from '../avatarController'
import { webglAvailable } from '../webgl'
import { GlbAvatar } from './GlbAvatar'
import { useGlb } from './useGlb'

export interface AvatarStageProps {
  controller: AvatarController
  avatarKey: string
  /** Shown to screen readers; the avatar itself is decorative. */
  label: string
  /** Called once if WebGL cannot start, so the room can fall back to text only. */
  onUnavailable?: () => void
  /** Frames per second, reported about once a second (for the performance check). */
  onFps?: (fps: number) => void
}

/**
 * The studio behind the interviewer, all drawn by the browser (no images): an ember glow on ink, two soft light
 * panels on a far wall, and a vignette. The canvas in front of it is transparent.
 */
const BACKDROP = {
  background: [
    'radial-gradient(120% 90% at 50% 45%, transparent 45%, rgb(0 0 0 / 0.6) 100%)',
    'radial-gradient(14% 46% at 14% 38%, rgb(255 152 3 / 0.22), transparent 100%)',
    'radial-gradient(10% 38% at 86% 32%, rgb(255 76 0 / 0.20), transparent 100%)',
    'linear-gradient(90deg, transparent 27%, rgb(255 255 255 / 0.035) 29% 37%, transparent 39% 61%, rgb(255 255 255 / 0.025) 63% 71%, transparent 73%)',
    'radial-gradient(62% 75% at 38% 38%, #a84408 0%, #5c2007 40%, #240c05 70%, transparent 100%)',
    '#131515',
  ].join(', '),
}

/** A shadow and a warm bounce of light below the interviewer. */
const FLOOR = {
  background: [
    'radial-gradient(42% 60% at 50% 100%, rgb(0 0 0 / 0.6), transparent 100%)',
    'radial-gradient(70% 100% at 50% 115%, rgb(255 76 0 / 0.28), transparent 100%)',
  ].join(', '),
}

function FpsMeter({ onFps }: { onFps: (fps: number) => void }) {
  const state = useRef({ frames: 0, since: 0 })
  useFrame(() => {
    const now = performance.now()
    const s = state.current
    if (!s.since) s.since = now
    s.frames++
    if (now - s.since >= 1000) {
      onFps(Math.round((s.frames * 1000) / (now - s.since)))
      s.frames = 0
      s.since = now
    }
  })
  return null
}

/** Stands in while the model loads, and for good if it cannot be loaded. */
function Portrait({ avatarKey }: { avatarKey: string }) {
  const src = avatarKey === 'alex' || avatarKey === 'priya' ? photo(avatarKey) : undefined
  return (
    <div className="absolute inset-0 grid place-items-center">
      {src ? (
        <img src={src} alt="" className="size-32 max-h-[70%] rounded-full object-cover ring-2 ring-white/25" />
      ) : (
        <span aria-hidden="true" className="grid size-32 place-items-center rounded-full bg-vivid-amber font-display text-4xl font-semibold text-ink">
          {avatarKey.charAt(0).toUpperCase()}
        </span>
      )}
    </div>
  )
}

/** The interviewer in a video-call shot: a GLB model against a dark studio backdrop. */
export default function GlbStage(props: AvatarStageProps) {
  const [supported] = useState(webglAvailable)
  const { onUnavailable } = props
  useEffect(() => {
    if (!supported) onUnavailable?.()
  }, [supported, onUnavailable])
  return supported ? <Stage {...props} /> : null
}

function Stage({ controller, avatarKey, label, onUnavailable, onFps }: AvatarStageProps) {
  const model = useGlb(avatarKey)
  return (
    <div role="img" aria-label={label} className="relative h-full w-full" style={BACKDROP}>
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/3" style={FLOOR} />
      <StageErrorBoundary onError={onUnavailable}>
        <Canvas
          style={{ position: 'relative' }}
          camera={{ position: [0, 1.43, 1.24], fov: 31, near: 0.1, far: 20 }}
          dpr={[1, 1.75]}
          gl={{ antialias: true, alpha: true, powerPreference: 'low-power', toneMapping: ACESFilmicToneMapping, outputColorSpace: SRGBColorSpace }}
        >
          {/* Three points: a warm key, a cool rim from behind, and a soft fill. */}
          <directionalLight position={[1, 1.8, 1.6]} color="#ffe3c2" intensity={1.9} />
          <directionalLight position={[-1.4, 2, -1.2]} color="#9ec5ff" intensity={1.6} />
          <directionalLight position={[1.6, 1.2, -1]} color="#ff8a3d" intensity={0.9} />
          <hemisphereLight args={['#fff4e8', '#2a2f3a', 1]} />
          {model.status === 'ready' && <GlbAvatar rig={model.rig} controller={controller} />}
          {onFps && <FpsMeter onFps={onFps} />}
        </Canvas>
      </StageErrorBoundary>
      {model.status !== 'ready' && <Portrait avatarKey={avatarKey} />}
    </div>
  )
}

/** A WebGL context that fails to start (or is lost badly) throws during render: the room falls back to text. */
class StageErrorBoundary extends Component<{ onError?: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.warn('[callcoach] avatar unavailable', error)
    this.props.onError?.()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}
