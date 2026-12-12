import type { Group, Mesh } from 'three'
import type { AvatarPose } from './codeAvatarDriver'

/** Meshes the pose moves each frame. */
export interface AvatarRig {
  body: Group | null
  shoulders: Group | null
  head: Group | null
  mouth: Mesh | null
  lowerLip: Mesh | null
  upperLip: Mesh | null
  cornerL: Mesh | null
  cornerR: Mesh | null
  irisL: Mesh | null
  irisR: Mesh | null
  lidL: Mesh | null
  lidR: Mesh | null
  browL: Mesh | null
  browR: Mesh | null
}

export type RigRefs = {
  [K in keyof AvatarRig]: (object: AvatarRig[K]) => void
}

/** A rig plus one stable ref callback per part, owned by the stage; the avatar component only attaches them. */
export function createRig(): { rig: AvatarRig; refs: RigRefs } {
  const rig: AvatarRig = {
    body: null,
    shoulders: null,
    head: null,
    mouth: null,
    lowerLip: null,
    upperLip: null,
    cornerL: null,
    cornerR: null,
    irisL: null,
    irisR: null,
    lidL: null,
    lidR: null,
    browL: null,
    browR: null,
  }
  const refs = Object.fromEntries(
    Object.keys(rig).map((part) => [
      part,
      (object: unknown) => void ((rig as unknown as Record<string, unknown>)[part] = object),
    ]),
  ) as RigRefs
  return { rig, refs }
}

export const EYE_X = 0.068
export const EYE_Y = 0.035
export const EYE_Z = 0.132
export const EYE_R = 0.024
export const BROW_Y = 0.085
export const MOUTH_Y = -0.085
export const MOUTH_Z = 0.138
/** Brows sit just in front of the forehead. */
export const BROW_Z = 0.132
/** Lips sit in front of the mouth opening. */
export const LIP_Z = MOUTH_Z + 0.014

/** Applies one frame's pose to the rig. Kept apart from the JSX so the mapping is easy to read and tune. */
export function applyPose(rig: AvatarRig, pose: AvatarPose): void {
  if (rig.body) {
    rig.body.rotation.x = 0.06 * pose.lean
    rig.body.position.z = 0.05 * pose.lean
    rig.body.scale.set(1 + 0.006 * pose.breathe, 1 + 0.01 * pose.breathe, 1)
  }
  if (rig.shoulders) rig.shoulders.position.y = 0.035 * pose.shoulderLift
  if (rig.head) rig.head.rotation.set(pose.headPitch, pose.headYaw, pose.headRoll)

  const width = 1 + 0.35 * pose.mouthWide + 0.25 * pose.smile - 0.4 * pose.mouthRound
  if (rig.mouth) {
    rig.mouth.scale.set(width, 0.08 + 0.92 * pose.jawOpen, 0.45)
    rig.mouth.position.y = MOUTH_Y - 0.012 * pose.jawOpen
  }
  if (rig.lowerLip) {
    rig.lowerLip.position.y = MOUTH_Y - 0.008 - 0.028 * pose.jawOpen
    rig.lowerLip.scale.set(1, width, 1)
  }
  if (rig.upperLip) {
    rig.upperLip.position.y = MOUTH_Y + 0.008 + 0.004 * pose.jawOpen
    rig.upperLip.scale.set(1, width, 1)
  }
  // Smile: the mouth corners lift and move out.
  for (const [corner, side] of [
    [rig.cornerL, -1],
    [rig.cornerR, 1],
  ] as const) {
    if (!corner) continue
    corner.position.set(side * (0.036 * width + 0.004), MOUTH_Y + 0.012 * pose.smile, LIP_Z - 0.004)
  }

  for (const [iris, side] of [
    [rig.irisL, -1],
    [rig.irisR, 1],
  ] as const) {
    if (!iris) continue
    iris.position.set(side * EYE_X + 0.012 * pose.gazeX, EYE_Y + 0.01 * pose.gazeY, EYE_Z + EYE_R * 0.82)
  }
  for (const lid of [rig.lidL, rig.lidR]) {
    if (!lid) continue
    // The lid is a skin-coloured disc that grows down from the top of the eye.
    const closed = Math.max(pose.lidClose, 0.12 + 0.1 * pose.smile)
    lid.scale.set(1, closed, 1)
    lid.position.y = EYE_Y + EYE_R - closed * EYE_R
  }
  for (const [brow, side] of [
    [rig.browL, -1],
    [rig.browR, 1],
  ] as const) {
    if (!brow) continue
    brow.position.y = BROW_Y + 0.018 * pose.browRaise - 0.008 * pose.browFurrow
    brow.rotation.z = side * (0.22 * pose.browFurrow - 0.05 * pose.browRaise)
  }
}

/** Lightens (amount > 0) or darkens (amount < 0) a #rrggbb colour. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16)
  const channel = (shift: number) => {
    const v = (n >> shift) & 0xff
    const out = amount < 0 ? v * (1 + amount) : v + (255 - v) * amount
    return Math.round(Math.max(0, Math.min(255, out)))
      .toString(16)
      .padStart(2, '0')
  }
  return `#${channel(16)}${channel(8)}${channel(0)}`
}
