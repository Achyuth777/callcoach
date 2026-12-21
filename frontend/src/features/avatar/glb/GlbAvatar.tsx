import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import type { AvatarController } from '../avatarController'
import { applyPose, type Rig } from './glbRig'

/** The loaded model. Reads the controller each frame and moves it; React does not re-render per frame. */
export function GlbAvatar({ rig, controller }: { rig: Rig; controller: AvatarController }) {
  const camera = useThree((state) => state.camera)
  const prefersReduced = useRef<MediaQueryList | undefined>(undefined)

  useEffect(() => {
    prefersReduced.current = window.matchMedia?.('(prefers-reduced-motion: reduce)')
  }, [])

  // A head-and-chest shot, placed from this model's head bone: the two models are not the same height.
  useEffect(() => {
    const { x, y, z } = rig.head
    camera.position.set(x, y + 0.03, z + 1.1)
    camera.lookAt(x, y - 0.05, z)
  }, [camera, rig])

  useFrame((_, delta) => {
    if (document.hidden) return
    const reduced = controller.reducedMotion || !!prefersReduced.current?.matches
    applyPose(rig, controller.frame(performance.now()), reduced, Math.min(delta, 0.05))
  })

  return <primitive object={rig.scene} />
}
