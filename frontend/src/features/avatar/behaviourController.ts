import type { AvatarDriver, Gaze } from './avatarDriver'

/** What the interviewer is doing, from the room's point of view. */
export type BehaviourPhase = 'idle' | 'speaking' | 'listening' | 'thinking'

export interface PhaseDetail {
  /** The first turn: a warm smile (PRD §9 "greeting"). */
  greeting?: boolean
  /** The goodbye turn: a warm smile. */
  closing?: boolean
}

export interface BehaviourOptions {
  /** Persona style; "demanding" smiles less (PRD §9 rules). */
  style: string
  /** Fewer gestures and glances, no idle sway (PRD §10). */
  reducedMotion: boolean
  random?: () => number
}

interface Timer {
  at: number
  run: (now: number) => void
}

const GESTURE_COOLDOWN_MS = 4000

/**
 * Turns interview state into interviewer body language (PRD §9), as commands to an AvatarDriver.
 * Timings are randomised so nothing visibly loops. Time is passed in (`now`, ms), so it is deterministic in tests;
 * the room calls `tick(now)` every frame.
 */
export class BehaviourController {
  private readonly driver: AvatarDriver
  private readonly random: () => number
  private readonly smile: number
  private reducedMotion: boolean
  private phase: BehaviourPhase = 'idle'
  private timers = new Map<string, Timer>()
  private lastGesture = -Infinity
  private nextNodAfter = Infinity

  constructor(driver: AvatarDriver, options: BehaviourOptions) {
    this.driver = driver
    this.random = options.random ?? Math.random
    this.reducedMotion = options.reducedMotion
    this.smile = options.style === 'demanding' ? 0.35 : 1
  }

  get currentPhase(): BehaviourPhase {
    return this.phase
  }

  /** Starts blinking and the idle look. */
  start(now: number): void {
    this.scheduleBlink(now)
    this.phase = 'idle'
    this.applyPhase(now, {})
  }

  setReducedMotion(reduced: boolean, now: number): void {
    if (reduced === this.reducedMotion) return
    this.reducedMotion = reduced
    this.applyPhase(now, {})
  }

  setPhase(phase: BehaviourPhase, now: number, detail: PhaseDetail = {}): void {
    // Same phase again (e.g. a repeated state message) changes nothing, unless it is a greeting or goodbye turn.
    if (phase === this.phase && !detail.greeting && !detail.closing) return
    this.phase = phase
    this.applyPhase(now, detail)
  }

  /** The voice started a sentence: sometimes a small gesture (not on every one, with a cool-down). */
  sentenceStarted(now: number): void {
    if (this.phase !== 'speaking' || now - this.lastGesture < GESTURE_COOLDOWN_MS) return
    if (this.random() >= (this.reducedMotion ? 0.1 : 0.35)) return
    this.lastGesture = now
    this.driver.gesture(this.random() < 0.7 ? 'tilt' : 'shrug')
  }

  /** New words heard from the candidate: an occasional listening nod. */
  candidateHeard(now: number): void {
    if (this.phase !== 'listening' || now < this.nextNodAfter) return
    this.driver.gesture('nod')
    this.nextNodAfter = now + this.between(3000, 7000) * (this.reducedMotion ? 2 : 1)
  }

  /** Runs whatever is due. */
  tick(now: number): void {
    for (const [name, timer] of [...this.timers]) {
      if (timer.at > now) continue
      this.timers.delete(name)
      timer.run(now)
    }
  }

  stop(): void {
    this.timers.clear()
  }

  private applyPhase(now: number, detail: PhaseDetail): void {
    const blink = this.timers.get('blink')
    this.timers.clear()
    if (blink) this.timers.set('blink', blink)
    const sway = (amount: number) => this.driver.setSway(this.reducedMotion ? 0 : amount)
    this.nextNodAfter = Infinity

    switch (this.phase) {
      case 'idle':
        this.driver.setMood('neutral', 0.5)
        this.driver.lookAt('ahead')
        this.driver.setPosture('upright')
        sway(1)
        break
      case 'speaking':
        if (detail.greeting || detail.closing) this.driver.setMood('happy', 0.8 * this.smile)
        else this.driver.setMood('neutral', 0.6)
        this.driver.lookAt('candidate')
        this.driver.setPosture('upright')
        sway(0.6)
        this.scheduleGlance(now)
        break
      case 'listening':
        this.driver.setMood('attentive', 0.6 * this.smile)
        this.driver.lookAt('candidate')
        this.driver.setPosture('forward')
        sway(0.3)
        // The first nod waits a moment: nodding at the first syllable looks mechanical.
        this.nextNodAfter = now + this.between(2000, 4000)
        break
      case 'thinking': {
        this.driver.setMood('thinking', 0.7)
        const away: Gaze = this.random() < 0.5 ? 'up' : 'aside'
        this.driver.lookAt(away)
        this.driver.setPosture('upright')
        sway(0.3)
        if (!this.reducedMotion) this.driver.gesture('tilt')
        this.at('look-back', now + this.between(800, 1500), () => this.driver.lookAt('candidate'))
        break
      }
    }
  }

  /** Speaking: mostly at the candidate, with short glances away. */
  private scheduleGlance(now: number): void {
    const wait = this.reducedMotion ? this.between(8000, 16000) : this.between(4000, 9000)
    this.at('glance', now + wait, (t) => {
      this.driver.lookAt('aside')
      this.at('glance-back', t + this.between(600, 1200), (t2) => {
        this.driver.lookAt('candidate')
        this.scheduleGlance(t2)
      })
    })
  }

  /** Blinks every 2–6 s, sometimes twice, in every phase. */
  private scheduleBlink(now: number): void {
    this.at('blink', now + this.between(2000, 6000), (t) => {
      this.driver.blink()
      if (this.random() < 0.15) this.at('blink-again', t + 180, () => this.driver.blink())
      this.scheduleBlink(t)
    })
  }

  private at(name: string, when: number, run: (now: number) => void): void {
    this.timers.set(name, { at: when, run })
  }

  private between(min: number, max: number): number {
    return min + this.random() * (max - min)
  }
}
