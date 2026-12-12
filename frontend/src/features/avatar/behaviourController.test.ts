import { describe, expect, it } from 'vitest'
import { RecordingDriver, seeded } from '../../test/avatarTestDriver'
import { BehaviourController } from './behaviourController'

function setup(style = 'friendly', reducedMotion = false, seed = 1) {
  const driver = new RecordingDriver()
  const behaviour = new BehaviourController(driver, {
    style,
    reducedMotion,
    random: seeded(seed),
  })
  behaviour.start(0)
  return { driver, behaviour }
}

/** Runs the clock from `from` to `to` in 50 ms frames. */
function run(behaviour: BehaviourController, from: number, to: number) {
  for (let t = from; t <= to; t += 50) behaviour.tick(t)
}

describe('BehaviourController', () => {
  it('starts idle: neutral, looking ahead, breathing', () => {
    const { driver } = setup()
    expect(driver.calls).toEqual(['mood:neutral:0.50', 'look:ahead', 'posture:upright', 'sway:1'])
  })

  it('greets with a smile; a demanding persona smiles less', () => {
    const friendly = setup('friendly')
    friendly.behaviour.setPhase('speaking', 100, { greeting: true })
    expect(friendly.driver.calls).toContain('mood:happy:0.80')
    const demanding = setup('demanding')
    demanding.behaviour.setPhase('speaking', 100, { greeting: true })
    expect(demanding.driver.calls).toContain('mood:happy:0.28')
  })

  it('blinks at varied intervals, in every phase', () => {
    const { driver, behaviour } = setup()
    const blinkTimes: number[] = []
    for (let t = 0; t <= 60_000; t += 50) {
      const before = driver.count('blink')
      behaviour.tick(t)
      if (t === 20_000) behaviour.setPhase('listening', t)
      if (driver.count('blink') > before) blinkTimes.push(t)
    }
    expect(blinkTimes.length).toBeGreaterThan(9)
    const gaps = blinkTimes
      .slice(1)
      .map((t, i) => t - blinkTimes[i])
      .filter((g) => g > 500)
    expect(new Set(gaps).size).toBeGreaterThan(3)
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(2000)
    expect(Math.max(...gaps)).toBeLessThanOrEqual(6050)
  })

  it('speaking: looks at the candidate, with short glances away that come back', () => {
    const { driver, behaviour } = setup()
    behaviour.setPhase('speaking', 0)
    driver.take()
    run(behaviour, 0, 30_000)
    const looks = driver.calls.filter((c) => c.startsWith('look'))
    expect(looks.length).toBeGreaterThanOrEqual(4)
    looks.forEach((look, i) => expect(look).toBe(i % 2 === 0 ? 'look:aside' : 'look:candidate'))
  })

  it('gestures at some sentence starts, never twice within the cool-down', () => {
    const { driver, behaviour } = setup()
    behaviour.setPhase('speaking', 0)
    driver.take()
    const gestureTimes: number[] = []
    for (let t = 0; t < 60_000; t += 1500) {
      const before = driver.count('gesture')
      behaviour.sentenceStarted(t)
      if (driver.count('gesture') > before) gestureTimes.push(t)
    }
    expect(gestureTimes.length).toBeGreaterThan(2)
    expect(gestureTimes.length).toBeLessThan(40)
    gestureTimes.slice(1).forEach((t, i) => expect(t - gestureTimes[i]).toBeGreaterThanOrEqual(4000))
  })

  it('listening: leans in, and nods now and then while the candidate talks, not at once', () => {
    const { driver, behaviour } = setup()
    driver.take()
    behaviour.setPhase('listening', 0)
    expect(driver.take()).toEqual(['mood:attentive:0.60', 'look:candidate', 'posture:forward', 'sway:0.3'])
    behaviour.candidateHeard(500)
    expect(driver.count('gesture:nod')).toBe(0)
    for (let t = 0; t < 30_000; t += 250) behaviour.candidateHeard(t)
    const nods = driver.count('gesture:nod')
    expect(nods).toBeGreaterThanOrEqual(3)
    expect(nods).toBeLessThanOrEqual(10)
  })

  it('thinking: looks up or aside, then back at the candidate', () => {
    const { driver, behaviour } = setup()
    driver.take()
    behaviour.setPhase('thinking', 0)
    const calls = driver.take()
    expect(calls[0]).toBe('mood:thinking:0.70')
    expect(['look:up', 'look:aside']).toContain(calls[1])
    run(behaviour, 0, 2000)
    expect(driver.calls).toContain('look:candidate')
  })

  it('reduced motion: no sway, no thinking gesture, far fewer sentence gestures', () => {
    const { driver, behaviour } = setup('friendly', true)
    expect(driver.calls).toContain('sway:0')
    behaviour.setPhase('thinking', 0)
    expect(driver.count('gesture')).toBe(0)
    behaviour.setPhase('speaking', 100)
    for (let t = 100; t < 120_000; t += 1500) behaviour.sentenceStarted(t)
    const reduced = driver.count('gesture')

    const normal = setup('friendly', false)
    normal.behaviour.setPhase('speaking', 100)
    for (let t = 100; t < 120_000; t += 1500) normal.behaviour.sentenceStarted(t)
    expect(reduced).toBeLessThan(normal.driver.count('gesture'))
  })

  it('a repeated phase changes nothing; leaving a phase cancels its timers', () => {
    const { driver, behaviour } = setup()
    behaviour.setPhase('speaking', 0)
    driver.take()
    behaviour.setPhase('speaking', 10)
    expect(driver.calls).toEqual([])
    behaviour.setPhase('idle', 20)
    driver.take()
    run(behaviour, 20, 30_000)
    expect(driver.calls.every((c) => c === 'blink')).toBe(true)
  })
})
