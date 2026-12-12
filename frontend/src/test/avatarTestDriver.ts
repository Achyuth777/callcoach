import type { AvatarDriver } from '../features/avatar/avatarDriver'

/** Records every command, for tests. */
export class RecordingDriver implements AvatarDriver {
  calls: string[] = []
  setMood(mood: string, intensity: number) {
    this.calls.push(`mood:${mood}:${intensity.toFixed(2)}`)
  }
  lookAt(gaze: string) {
    this.calls.push(`look:${gaze}`)
  }
  gesture(gesture: string) {
    this.calls.push(`gesture:${gesture}`)
  }
  blink() {
    this.calls.push('blink')
  }
  setPosture(posture: string) {
    this.calls.push(`posture:${posture}`)
  }
  setSway(amount: number) {
    this.calls.push(`sway:${amount}`)
  }
  count(prefix: string) {
    return this.calls.filter((c) => c.startsWith(prefix)).length
  }
  take() {
    const out = this.calls
    this.calls = []
    return out
  }
}

/** Deterministic random numbers (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
