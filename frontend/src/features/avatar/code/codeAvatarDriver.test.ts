import { describe, expect, it } from 'vitest'
import { seeded } from '../../../test/avatarTestDriver'
import type { MouthSample } from '../lipSync'
import { CodeAvatarDriver } from './codeAvatarDriver'
import { createRig } from './rigPose'

const SILENT: MouthSample = { viseme: 'sil', weight: 0 }

/** Runs frames every 16 ms from `from` to `to`; returns the last pose. */
function run(driver: CodeAvatarDriver, from: number, to: number, mouth: MouthSample = SILENT) {
  let pose = driver.update(from, mouth)
  for (let t = from + 16; t <= to; t += 16) pose = driver.update(t, mouth)
  return pose
}

describe('CodeAvatarDriver', () => {
  it('opens the jaw quickly for open vowels and keeps lips closed for P/B/M', () => {
    const driver = new CodeAvatarDriver(seeded(1))
    expect(run(driver, 0, 120, { viseme: 'aa', weight: 1 }).jawOpen).toBeGreaterThan(0.9)
    expect(run(driver, 130, 250, { viseme: 'PP', weight: 1 }).jawOpen).toBeLessThan(0.05)
    const round = run(driver, 260, 400, { viseme: 'U', weight: 1 })
    expect(round.mouthRound).toBeGreaterThan(0.9)
    expect(round.mouthWide).toBeLessThan(0.1)
  })

  it('eases mood slowly, scaled by intensity', () => {
    const driver = new CodeAvatarDriver(seeded(1))
    driver.setMood('happy', 0.5)
    expect(run(driver, 0, 100).smile).toBeLessThan(0.2)
    expect(run(driver, 116, 3000).smile).toBeCloseTo(0.5, 1)
  })

  it('blinks once, briefly, starting at the next frame', () => {
    const driver = new CodeAvatarDriver(seeded(1))
    run(driver, 0, 1000)
    driver.blink()
    const lids: number[] = []
    for (let t = 1016; t < 1400; t += 16) lids.push(driver.update(t, SILENT).lidClose)
    expect(Math.max(...lids)).toBeGreaterThan(0.9)
    expect(lids[lids.length - 1]).toBe(0)
  })

  it('nods: the head dips and returns', () => {
    const driver = new CodeAvatarDriver(seeded(1))
    const rest = run(driver, 0, 500).headPitch
    driver.gesture('nod')
    const pitches: number[] = []
    for (let t = 516; t < 1500; t += 16) pitches.push(driver.update(t, SILENT).headPitch)
    expect(Math.max(...pitches)).toBeGreaterThan(rest + 0.1)
    expect(pitches[pitches.length - 1]).toBeCloseTo(rest, 2)
  })

  it('turns the head part of the way towards a glance', () => {
    const driver = new CodeAvatarDriver(seeded(1))
    driver.setSway(0)
    driver.lookAt('aside')
    const pose = run(driver, 0, 1000)
    expect(Math.abs(pose.gazeX)).toBeCloseTo(0.6, 1)
    expect(Math.abs(pose.headYaw)).toBeGreaterThan(0.1)
    expect(Math.abs(pose.headYaw)).toBeLessThan(Math.abs(pose.gazeX))
  })

  it('no sway: no breathing', () => {
    const driver = new CodeAvatarDriver(seeded(1))
    driver.setSway(0)
    expect(Math.abs(run(driver, 0, 8000).breathe)).toBeLessThan(0.01)
  })
})

describe('createRig', () => {
  it('fills the rig through its ref callbacks', () => {
    const { rig, refs } = createRig()
    const head = {} as never
    refs.head(head)
    expect(rig.head).toBe(head)
    refs.head(null)
    expect(rig.head).toBeNull()
  })
})
