/**
 * The one seam between the interview room and whatever draws the interviewer (ARCHITECTURE.md §3.4).
 * Phase 6 draws a code-built avatar; a rigged model with TalkingHead can implement the same interface later.
 * Commands are targets: the driver eases towards them frame by frame.
 */

/** Facial mood. `attentive` is the listening face; `thinking` the brief "considering" look. */
export type Mood = 'neutral' | 'happy' | 'attentive' | 'thinking'

/** Where the eyes and head point. */
export type Gaze = 'candidate' | 'aside' | 'up' | 'ahead'

/** Body language available without hands (the code-built avatar has head and shoulders only). */
export type Gesture = 'nod' | 'tilt' | 'shrug' | 'lean-in'

/** Mouth shapes: the 15 Oculus visemes, which TalkingHead and ARKit-style models also use. */
export type Viseme = 'sil' | 'PP' | 'FF' | 'TH' | 'DD' | 'kk' | 'CH' | 'SS' | 'nn' | 'RR' | 'aa' | 'E' | 'I' | 'O' | 'U'

export type Posture = 'upright' | 'forward'

export interface AvatarDriver {
  /** `intensity` 0–1 scales the expression (a demanding persona smiles less). */
  setMood(mood: Mood, intensity: number): void
  lookAt(gaze: Gaze): void
  gesture(gesture: Gesture): void
  blink(): void
  setPosture(posture: Posture): void
  /** Breathing and idle sway, 0 (still, reduced motion) to 1. */
  setSway(amount: number): void
}
