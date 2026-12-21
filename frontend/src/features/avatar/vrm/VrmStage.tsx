import { Canvas, useFrame } from '@react-three/fiber'
import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three'
import { photo } from '../../landing/photos'
import type { AvatarController } from '../avatarController'
import { webglAvailable } from '../webgl'
import { useVrm } from './useVrm'
import { VrmAvatar } from './VrmAvatar'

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

const BACKDROP = { background: 'radial-gradient(ellipse at 50% 40%, #3a332b 0%, #1e1d1b 45%, #131515 80%)' }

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

/** The interviewer in a video-call shot: a VRM model against a dark studio backdrop. */
export default function VrmStage(props: AvatarStageProps) {
  const [supported] = useState(webglAvailable)
  const { onUnavailable } = props
  useEffect(() => {
    if (!supported) onUnavailable?.()
  }, [supported, onUnavailable])
  return supported ? <Stage {...props} /> : null
}

function Stage({ controller, avatarKey, label, onUnavailable, onFps }: AvatarStageProps) {
  const model = useVrm(avatarKey)
  return (
    <div role="img" aria-label={label} className="relative h-full w-full" style={BACKDROP}>
      <StageErrorBoundary onError={onUnavailable}>
        <Canvas
          camera={{ position: [0, 1.4, 1.15], fov: 32, near: 0.1, far: 20 }}
          dpr={[1, 1.75]}
          gl={{ antialias: true, alpha: true, powerPreference: 'low-power', toneMapping: ACESFilmicToneMapping, outputColorSpace: SRGBColorSpace }}
        >
          {/* Three points: a warm key, a cool rim from behind, and a soft fill. */}
          <directionalLight position={[1, 1.8, 1.6]} color="#ffe3c2" intensity={2.1} />
          <directionalLight position={[-1.4, 2, -1.2]} color="#9ec5ff" intensity={1.8} />
          <hemisphereLight args={['#fff4e8', '#2a2f3a', 1]} />
          {model.status === 'ready' && <VrmAvatar vrm={model.vrm} controller={controller} />}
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
