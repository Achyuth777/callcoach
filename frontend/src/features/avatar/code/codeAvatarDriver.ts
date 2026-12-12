import type { AvatarDriver, Gaze, Gesture, Mood, Posture, Viseme } from '../avatarDriver'
import type { MouthSample } from '../lipSync'

/** Everything the code-built avatar's meshes need for one frame. Angles in radians, the rest 0–1 unless noted. */
export interface AvatarPose {
  jawOpen: number
  mouthWide: number
  mouthRound: number
  smile: number
  browRaise: number
  browFurrow: number
  /** 0 open, 1 closed. */
  lidClose: number
  /** Eye direction, −1..1 (right/up positive, from the avatar's view of the camera). */
  gazeX: number
  gazeY: number
  headPitch: number
  headYaw: number
  headRoll: number
  shoulderLift: number
  lean: number
  /** Breathing, −1..1, already scaled by the sway amount. */
  breathe: number
}

interface MouthShape {
  open: number
  wide: number
  round: number
}

/** Rough mouth geometry per viseme: how far the jaw opens, how wide and how rounded the lips are. */
export const MOUTH_SHAPES: Record<Viseme, MouthShape> = {
  sil: { open: 0, wide: 0, round: 0 },
  PP: { open: 0, wide: 0, round: 0.1 },
  FF: { open: 0.15, wide: 0.2, round: 0 },
  TH: { open: 0.25, wide: 0.2, round: 0 },
  DD: { open: 0.3, wide: 0.25, round: 0 },
  kk: { open: 0.35, wide: 0.2, round: 0 },
  CH: { open: 0.3, wide: 0, round: 0.6 },
  SS: { open: 0.15, wide: 0.5, round: 0 },
  nn: { open: 0.25, wide: 0.2, round: 0 },
  RR: { open: 0.3, wide: 0, round: 0.4 },
  aa: { open: 1, wide: 0.3, round: 0 },
  E: { open: 0.6, wide: 0.6, round: 0 },
  I: { open: 0.4, wide: 0.8, round: 0 },
  O: { open: 0.7, wide: 0, round: 0.8 },
  U: { open: 0.4, wide: 0, round: 1 },
}

const GAZE: Record<Gaze, [number, number]> = {
  candidate: [0, 0],
  ahead: [0, -0.1],
  up: [0.35, 0.6],
  aside: [0.6, -0.15],
}

const MOODS: Record<Mood, { smile: number; browRaise: number; browFurrow: number }> = {
  neutral: { smile: 0, browRaise: 0, browFurrow: 0 },
  happy: { smile: 1, browRaise: 0.35, browFurrow: 0 },
  attentive: { smile: 0.35, browRaise: 0.25, browFurrow: 0 },
  thinking: { smile: 0, browRaise: 0, browFurrow: 0.7 },
}

/** Gesture lengths; each plays as a smooth in-and-out bump. */
const GESTURE_MS: Record<Gesture, number> = {
  nod: 700,
  tilt: 1400,
  shrug: 900,
  'lean-in': 1200,
}
const BLINK_MS = 160

interface ActiveGesture {
  gesture: Gesture
  /** Null until the next frame: a gesture starts on the frame after it is commanded. */
  start: number | null
  /** Tilt and glance side: ±1. */
  side: number
}

/** How quickly each part follows its target (time constant, ms): mouth fast, mood and posture slow. */
const TAU = { mouth: 35, gaze: 90, mood: 400, posture: 700, sway: 1000 }

/**
 * The code-built avatar's AvatarDriver (ADR 0007). Commands set targets; `update` eases towards them, plays
 * gestures and blinks, and returns the pose for this frame. No WebGL here, so it is unit-testable.
 */
export class CodeAvatarDriver implements AvatarDriver {
  private readonly random: () => number
  private moodTarget = MOODS.neutral
  private moodIntensity = 0.5
  private gazeTarget: [number, number] = GAZE.ahead
  private leanTarget = 0
  private swayTarget = 1
  private sway = 1
  private gestures: ActiveGesture[] = []
  private blinkStart: number | null = -Infinity
  private last: number | null = null
  private readonly current: AvatarPose = {
    jawOpen: 0,
    mouthWide: 0,
    mouthRound: 0,
    smile: 0,
    browRaise: 0,
    browFurrow: 0,
    lidClose: 0,
    gazeX: 0,
    gazeY: 0,
    headPitch: 0,
    headYaw: 0,
    headRoll: 0,
    shoulderLift: 0,
    lean: 0,
    breathe: 0,
  }
  constructor(random: () => number = Math.random) {
    this.random = random
  }

  setMood(mood: Mood, intensity: number): void {
    this.moodTarget = MOODS[mood]
    this.moodIntensity = Math.max(0, Math.min(1, intensity))
  }

  lookAt(gaze: Gaze): void {
    const [x, y] = GAZE[gaze]
    // Glances go left or right at random, so they don't always land on the same spot.
    this.gazeTarget = gaze === 'aside' || gaze === 'up' ? [x * (this.random() < 0.5 ? -1 : 1), y] : [x, y]
  }

  gesture(gesture: Gesture): void {
    this.gestures.push({
      gesture,
      start: null,
      side: this.random() < 0.5 ? -1 : 1,
    })
  }

  blink(): void {
    this.blinkStart = null
  }

  setPosture(posture: Posture): void {
    this.leanTarget = posture === 'forward' ? 1 : 0
  }

  setSway(amount: number): void {
    this.swayTarget = Math.max(0, Math.min(1, amount))
  }

  /** Advances to `now` (ms) and returns this frame's pose. `mouth` comes from the lip-sync track. */
  update(now: number, mouth: MouthSample): AvatarPose {
    const dt = this.last === null ? 16 : Math.min(100, Math.max(0, now - this.last))
    this.last = now
    for (const g of this.gestures) g.start ??= now
    this.blinkStart ??= now

    const c = this.current
    const ease = (value: number, target: number, tau: number) => value + (target - value) * (1 - Math.exp(-dt / tau))

    const shape = MOUTH_SHAPES[mouth.viseme]
    c.jawOpen = ease(c.jawOpen, shape.open * mouth.weight, TAU.mouth)
    c.mouthWide = ease(c.mouthWide, shape.wide * mouth.weight, TAU.mouth)
    c.mouthRound = ease(c.mouthRound, shape.round * mouth.weight, TAU.mouth)

    c.smile = ease(c.smile, this.moodTarget.smile * this.moodIntensity, TAU.mood)
    c.browRaise = ease(c.browRaise, this.moodTarget.browRaise * this.moodIntensity, TAU.mood)
    c.browFurrow = ease(c.browFurrow, this.moodTarget.browFurrow * this.moodIntensity, TAU.mood)

    c.gazeX = ease(c.gazeX, this.gazeTarget[0], TAU.gaze)
    c.gazeY = ease(c.gazeY, this.gazeTarget[1], TAU.gaze)
    c.lean = ease(c.lean, this.leanTarget, TAU.posture)
    this.sway = ease(this.sway, this.swayTarget, TAU.sway)

    // The head follows the eyes part of the way.
    // Gestures add short bumps on top of the eased values (the eased state itself is not changed).
    let pitch = -c.gazeY * 0.12
    let roll = 0
    let shoulders = 0
    let browBump = 0
    let leanBump = 0
    this.gestures = this.gestures.filter((g) => now - (g.start as number) < GESTURE_MS[g.gesture])
    for (const g of this.gestures) {
      const bump = Math.sin((Math.PI * (now - (g.start as number))) / GESTURE_MS[g.gesture])
      if (g.gesture === 'nod') pitch += 0.14 * bump
      else if (g.gesture === 'tilt') roll += 0.09 * bump * g.side
      else if (g.gesture === 'shrug') {
        shoulders += bump
        browBump += 0.4 * bump
      } else leanBump += 0.5 * bump
    }

    const sinceBlink = now - (this.blinkStart as number)
    return {
      ...c,
      headPitch: pitch,
      headYaw: c.gazeX * 0.22 + Math.sin(now / 3100) * 0.03 * this.sway,
      headRoll: roll,
      shoulderLift: Math.min(1, shoulders),
      browRaise: Math.min(1, c.browRaise + browBump),
      lean: Math.min(1, c.lean + leanBump),
      breathe: Math.sin((2 * Math.PI * now) / 4200) * this.sway,
      lidClose: sinceBlink >= 0 && sinceBlink < BLINK_MS ? Math.sin((Math.PI * sinceBlink) / BLINK_MS) : 0,
    }
  }
}
