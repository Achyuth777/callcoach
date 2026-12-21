import { Euler, Mesh, Quaternion, SkinnedMesh, Texture, Vector3, type Object3D } from 'three'
import type { AvatarPose } from '../code/codeAvatarDriver'

/** How far below level the arms hang, out of the model's T-pose or A-pose (radians). */
const ARM_ANGLE = 1.27
const BONES = ['Head', 'Neck', 'Spine1', 'Spine2'] as const

type BoneName = (typeof BONES)[number]

export interface Rig {
  scene: Object3D
  /** Where the head is, to aim the camera. */
  head: Vector3
  faces: Mesh[]
  /** Each moving bone with the rotation it was modelled in: poses turn it from there. */
  bones: Partial<Record<BoneName, { bone: Object3D; rest: Quaternion }>>
}

/** Readies a freshly loaded model: lowers its arms and notes what can move. */
export function prepare(scene: Object3D): Rig {
  const faces: Mesh[] = []
  scene.traverse((object) => {
    // Skinned meshes move outside their resting bounds, so they must not be culled by them.
    object.frustumCulled = false
    if (object instanceof Mesh && object.morphTargetDictionary) {
      // Weights the model was saved with (a lowered tongue, say): movement is added on top of them.
      object.userData.rest = [...object.morphTargetInfluences!]
      faces.push(object)
    }
  })
  lowerArm(scene, 'Left')
  lowerArm(scene, 'Right')
  scene.updateMatrixWorld(true)

  const bones: Rig['bones'] = {}
  for (const name of BONES) {
    const bone = scene.getObjectByName(name)
    if (bone) bones[name] = { bone, rest: bone.quaternion.clone() }
  }
  const head = bones.Head?.bone.getWorldPosition(new Vector3()) ?? new Vector3(0, 1.6, 0)
  return { scene, head, faces, bones }
}

/** Turns the upper arm so that it points down and slightly out, whatever axes the rig was built with. */
function lowerArm(scene: Object3D, side: 'Left' | 'Right') {
  const arm = scene.getObjectByName(`${side}Arm`)
  const elbow = scene.getObjectByName(`${side}ForeArm`)
  if (!arm?.parent || !elbow) return
  scene.updateMatrixWorld(true)
  const from = elbow.getWorldPosition(new Vector3()).sub(arm.getWorldPosition(new Vector3())).normalize()
  const to = new Vector3(Math.sign(from.x) * Math.cos(ARM_ANGLE), -Math.sin(ARM_ANGLE), 0)
  const world = new Quaternion().setFromUnitVectors(from, to).multiply(arm.getWorldQuaternion(new Quaternion()))
  arm.quaternion.copy(arm.parent.getWorldQuaternion(new Quaternion()).invert().multiply(world))
}

const euler = new Euler()
const turn = new Quaternion()

function rotate(rig: Rig, name: BoneName, x: number, y: number, z: number) {
  const entry = rig.bones[name]
  entry?.bone.quaternion.copy(entry.rest).multiply(turn.setFromEuler(euler.set(x, y, z)))
}

/** The ARKit and Oculus viseme weights for one pose. */
function weights(pose: AvatarPose, reduced: boolean): Record<string, number> {
  const mouth = reduced ? 0.4 : 1
  const jaw = pose.jawOpen * mouth
  const round = pose.mouthRound * mouth
  const wide = pose.mouthWide * mouth
  const open = jaw * (1 - 0.6 * round)
  const smile = reduced ? 0 : pose.smile
  const raise = reduced ? 0 : pose.browRaise
  const furrow = reduced ? 0 : pose.browFurrow
  return {
    jawOpen: open * 0.3,
    viseme_aa: open * 0.45,
    mouthOpen: open * 0.1,
    viseme_O: round * 0.6,
    viseme_U: round * 0.3,
    mouthFunnel: round * 0.3,
    viseme_E: wide * 0.4,
    viseme_I: wide * 0.3,
    mouthStretchLeft: wide * 0.25,
    mouthStretchRight: wide * 0.25,
    eyeBlinkLeft: pose.lidClose,
    eyeBlinkRight: pose.lidClose,
    eyesClosed: pose.lidClose,
    mouthSmileLeft: smile * 0.3,
    mouthSmileRight: smile * 0.3,
    mouthSmile: smile * 0.15,
    browInnerUp: raise * 0.5,
    browOuterUpLeft: raise * 0.35,
    browOuterUpRight: raise * 0.35,
    browDownLeft: furrow * 0.35,
    browDownRight: furrow * 0.35,
  }
}

/**
 * Puts one frame's pose on the model. With reduced motion the body holds still: only the eyes blink and the mouth
 * moves a little.
 */
export function applyPose(rig: Rig, pose: AvatarPose, reduced: boolean, delta: number): void {
  const motion = reduced ? 0 : 1
  const pitch = pose.headPitch * motion
  const yaw = pose.headYaw * motion
  const roll = pose.headRoll * motion
  rotate(rig, 'Neck', pitch * 0.4, yaw * 0.4, roll * 0.4)
  rotate(rig, 'Head', pitch * 0.6, yaw * 0.6, roll * 0.6)
  rotate(rig, 'Spine1', pose.lean * motion * 0.04, 0, 0)
  rotate(rig, 'Spine2', (pose.lean * 0.02 + pose.breathe * 0.012) * motion, 0, 0)

  const targets = weights(pose, reduced)
  const ease = 1 - Math.exp(-delta * 30) // takes the jitter off without lagging behind the voice
  for (const mesh of rig.faces) {
    const dictionary = mesh.morphTargetDictionary!
    const influences = mesh.morphTargetInfluences!
    const rest = mesh.userData.rest as number[]
    for (const name in targets) {
      const index = dictionary[name]
      // `eyesClosed` closes the same lids as the two blinks: only for a model without them.
      if (index === undefined || (name === 'eyesClosed' && 'eyeBlinkLeft' in dictionary)) continue
      const target = Math.min(1, Math.max(0, rest[index] + targets[name]))
      influences[index] += (target - influences[index]) * ease
    }
  }
}

/** Frees everything the model holds on the graphics card. */
export function dispose(scene: Object3D): void {
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return
    object.geometry.dispose()
    if (object instanceof SkinnedMesh) object.skeleton.dispose()
    for (const material of [object.material].flat()) {
      for (const value of Object.values(material)) if (value instanceof Texture) value.dispose()
      material.dispose()
    }
  })
}
