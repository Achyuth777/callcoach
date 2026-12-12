import { Canvas, useFrame } from '@react-three/fiber'
import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import type { AvatarController } from '../avatarController'
import { webglAvailable } from '../webgl'
import { lookFor } from './avatarLooks'
import { CodeAvatar } from './CodeAvatar'
import { applyPose, createRig } from './rigPose'

/** Reads the controller each frame and moves the meshes; React does not re-render per frame. */
function Animated({ controller, avatarKey }: { controller: AvatarController; avatarKey: string }) {
  const [{ rig, refs }] = useState(createRig)
  useFrame(() => applyPose(rig, controller.frame(performance.now())))
  return <CodeAvatar look={lookFor(avatarKey)} refs={refs} />
}

function Room() {
  return (
    <>
      {/* Back wall and desk */}
      <mesh position={[0, 1.4, -0.9]}>
        <planeGeometry args={[6, 3]} />
        <meshStandardMaterial color="#cbd5e1" roughness={1} />
      </mesh>
      <mesh position={[0.9, 1.55, -0.88]}>
        <planeGeometry args={[0.5, 0.7]} />
        <meshStandardMaterial color="#94a3b8" roughness={1} />
      </mesh>
      <mesh position={[0, 0.95, 0.35]}>
        <boxGeometry args={[1.6, 0.05, 0.6]} />
        <meshStandardMaterial color="#7c5a3c" roughness={0.6} />
      </mesh>
    </>
  )
}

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

/** The interviewer, seated behind a desk, head-and-shoulders camera (ADR 0007). */
export default function AvatarStage({ controller, avatarKey, label, onUnavailable, onFps }: AvatarStageProps) {
  const [supported] = useState(webglAvailable)
  useEffect(() => {
    if (!supported) onUnavailable?.()
  }, [supported, onUnavailable])
  if (!supported) return null
  return (
    <div role="img" aria-label={label} className="h-full w-full">
      <StageErrorBoundary onError={onUnavailable}>
        <Canvas
          camera={{ position: [0, 1.45, 1.7], fov: 30 }}
          dpr={[1, 1.75]}
          gl={{ antialias: true, powerPreference: 'low-power' }}
          onCreated={({ camera }) => camera.lookAt(0, 1.36, 0)}
        >
          <color attach="background" args={['#e2e8f0']} />
          <hemisphereLight args={['#ffffff', '#64748b', 1.1]} />
          <directionalLight position={[1.2, 2.4, 2]} intensity={1.6} />
          <directionalLight position={[-1.5, 1.6, 1]} intensity={0.5} />
          <Room />
          <Animated controller={controller} avatarKey={avatarKey} />
          {onFps && <FpsMeter onFps={onFps} />}
        </Canvas>
      </StageErrorBoundary>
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
