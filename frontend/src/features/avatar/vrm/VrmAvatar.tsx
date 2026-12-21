import type { VRM } from '@pixiv/three-vrm'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Vector3 } from 'three'
import type { AvatarController } from '../avatarController'
import { applyPose } from './vrmPose'

/** The loaded model. Reads the controller each frame and moves its bones; React does not re-render per frame. */
export function VrmAvatar({ vrm, controller }: { vrm: VRM; controller: AvatarController }) {
  const camera = useThree((state) => state.camera)
  const still = useRef(false)
  const prefersReduced = useRef<MediaQueryList | undefined>(undefined)

  useEffect(() => {
    prefersReduced.current = window.matchMedia?.('(prefers-reduced-motion: reduce)')
  }, [])

  // A head-and-chest shot at eye height, measured from this model: they are not all the same height.
  useEffect(() => {
    vrm.scene.updateMatrixWorld(true)
    const head = vrm.humanoid.getRawBoneNode('head')?.getWorldPosition(new Vector3())
    const height = head?.y ?? 1.4
    camera.position.set(0, height + 0.05, 1.15)
    camera.lookAt(0, height - 0.05, 0)
  }, [camera, vrm])

  useFrame((_, delta) => {
    if (document.hidden) return
    const reduced = controller.reducedMotion || !!prefersReduced.current?.matches
    applyPose(vrm, controller.frame(performance.now()), reduced)
    if (reduced) {
      // Everything but the spring bones, so hair and clothes hang still.
      if (!still.current) vrm.springBoneManager?.reset()
      vrm.humanoid.update()
      vrm.expressionManager?.update()
    } else {
      vrm.update(Math.min(delta, 0.05))
    }
    still.current = reduced
  })

  return <primitive object={vrm.scene} />
}
