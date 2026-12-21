import type { VRM } from '@pixiv/three-vrm'
import type { AvatarPose } from '../code/codeAvatarDriver'

/** How far the arms come down from the model's T-pose (radians). */
const ARM_DOWN = 1.25
const clamp = (value: number) => Math.min(1, Math.max(0, value))

/**
 * Puts one frame's pose on the model. With reduced motion the body holds still: only the eyes blink and the mouth
 * moves a little.
 */
export function applyPose(vrm: VRM, pose: AvatarPose, reduced: boolean): void {
  // VRM 0.x models are built facing the other way, so turns about x and z are mirrored (the scene itself is rotated).
  const facing = vrm.meta.metaVersion === '0' ? -1 : 1
  const motion = reduced ? 0 : 1
  const bone = (name: Parameters<VRM['humanoid']['getNormalizedBoneNode']>[0]) => vrm.humanoid.getNormalizedBoneNode(name)

  const breathe = pose.breathe * motion
  const lean = pose.lean * motion
  const pitch = pose.headPitch * motion
  const yaw = pose.headYaw * motion
  const roll = pose.headRoll * motion
  bone('neck')?.rotation.set(facing * pitch * 0.4, yaw * 0.4, facing * roll * 0.4)
  bone('head')?.rotation.set(facing * pitch * 0.6, yaw * 0.6, facing * roll * 0.6)
  bone('spine')?.rotation.set(facing * lean * 0.06, 0, 0)
  bone('chest')?.rotation.set(facing * breathe * 0.015, 0, 0)
  const lift = pose.shoulderLift * motion * 0.12
  bone('leftUpperArm')?.rotation.set(0, 0, -facing * (ARM_DOWN - lift))
  bone('rightUpperArm')?.rotation.set(0, 0, facing * (ARM_DOWN - lift))

  // VRM 0.x names (a, i, u, e, joy) are mapped to these by the loader.
  const mouth = reduced ? 0.4 : 1
  const face = vrm.expressionManager
  face?.setValue('aa', clamp(pose.jawOpen * (1 - 0.6 * pose.mouthRound)) * mouth)
  face?.setValue('ou', clamp(pose.mouthRound) * mouth)
  face?.setValue('ee', clamp(pose.mouthWide * 0.5) * mouth)
  face?.setValue('ih', clamp(pose.mouthWide * 0.35) * mouth)
  face?.setValue('blink', clamp(pose.lidClose))
  face?.setValue('happy', clamp(pose.smile) * 0.2)
}
