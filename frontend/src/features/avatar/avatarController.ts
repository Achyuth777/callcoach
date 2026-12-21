import { BehaviourController, type BehaviourPhase, type PhaseDetail } from './behaviourController'
import { CodeAvatarDriver, type AvatarPose } from './code/codeAvatarDriver'
import { estimateDurationMs, estimateSchedule, LipSyncTrack } from './lipSync'

export interface AvatarControllerOptions {
  style: string
  reducedMotion: boolean
  random?: () => number
}

/**
 * What the room talks to: behaviour rules, lip sync and the pose driver behind one object.
 * All times are on one clock (performance.now() in the browser); the stage calls `frame(now)` every frame.
 */
export class AvatarController {
  private readonly driver: CodeAvatarDriver
  private readonly behaviour: BehaviourController
  private readonly track = new LipSyncTrack()
  private started = false
  /** The current sentence's mouth timings are estimates, until the voice reports real word boundaries. */
  private estimating = false
  private reduced: boolean

  constructor(options: AvatarControllerOptions) {
    this.driver = new CodeAvatarDriver(options.random)
    this.behaviour = new BehaviourController(this.driver, options)
    this.reduced = options.reducedMotion
  }

  /** The clock starts on first use (a phase change or the first frame), so construction needs no time. */
  private ensureStarted(now: number): void {
    if (this.started) return
    this.started = true
    this.behaviour.start(now)
  }

  get phase(): BehaviourPhase {
    return this.behaviour.currentPhase
  }

  /** For the stage, which has movement of its own to switch off. */
  get reducedMotion(): boolean {
    return this.reduced
  }

  setPhase(phase: BehaviourPhase, now: number, detail?: PhaseDetail): void {
    this.ensureStarted(now)
    if (phase !== 'speaking') this.track.clear()
    this.behaviour.setPhase(phase, now, detail)
  }

  setReducedMotion(reduced: boolean, now: number): void {
    this.ensureStarted(now)
    this.reduced = reduced
    this.behaviour.setReducedMotion(reduced, now)
  }

  /**
   * A sentence starting now. Its words are scheduled from estimates at once, so the mouth moves even with voices
   * that send no word boundaries; the first real boundary (`word`) replaces the estimates.
   */
  sentence(text: string, now: number, rate = 1): void {
    this.behaviour.sentenceStarted(now)
    this.track.clear()
    this.estimating = true
    for (const w of estimateSchedule(text, rate)) this.track.addWord(w.word, now + w.startMs, w.durationMs)
  }

  /** A word the voice is starting now (speechSynthesis `boundary` event). Its length is estimated. */
  word(word: string, now: number, rate = 1): void {
    if (this.estimating) {
      this.track.clear()
      this.estimating = false
    }
    this.track.addWord(word, now, estimateDurationMs(word, rate))
  }

  /** The voice stopped (finished or cancelled): close the mouth. */
  silence(): void {
    this.track.clear()
    this.estimating = false
  }

  /** The candidate said something (an interim caption changed). */
  candidateHeard(now: number): void {
    this.behaviour.candidateHeard(now)
  }

  frame(now: number): AvatarPose {
    this.ensureStarted(now)
    this.behaviour.tick(now)
    const pose = this.driver.update(now, this.track.sample(now))
    this.track.prune(now)
    return pose
  }

  stop(): void {
    this.behaviour.stop()
    this.track.clear()
    this.started = false
  }
}
