import { describe, expect, it } from 'vitest'
import { seeded } from '../../test/avatarTestDriver'
import { AvatarController } from './avatarController'

function frames(controller: AvatarController, from: number, to: number) {
  const out = []
  for (let t = from; t <= to; t += 16) out.push(controller.frame(t))
  return out
}

describe('AvatarController', () => {
  it('moves the mouth for words from boundary events, and closes it on silence', () => {
    const c = new AvatarController({
      style: 'friendly',
      reducedMotion: false,
      random: seeded(2),
    })
    c.setPhase('speaking', 0)
    c.word('Hello', 100)
    expect(Math.max(...frames(c, 0, 500).map((p) => p.jawOpen))).toBeGreaterThan(0.4)
    c.word('again', 600)
    frames(c, 516, 650)
    c.silence()
    expect(frames(c, 666, 900).at(-1)!.jawOpen).toBeLessThan(0.05)
  })

  it('schedules a whole sentence from estimates when the voice sends no boundaries', () => {
    const c = new AvatarController({
      style: 'friendly',
      reducedMotion: false,
      random: seeded(2),
    })
    c.setPhase('speaking', 0)
    c.sentence('Tell me about a hard bug you fixed.', 0)
    const open = frames(c, 0, 4000).map((p) => p.jawOpen)
    expect(open.filter((v) => v > 0.3).length).toBeGreaterThan(20)
    expect(open.at(-1)).toBeLessThan(0.05)
  })

  it('real word boundaries replace the estimated timings', () => {
    const c = new AvatarController({ style: 'friendly', reducedMotion: false, random: seeded(2) })
    c.setPhase('speaking', 0)
    c.sentence('Hello there, how are you today?', 0)
    c.word('Hello', 50)
    // The estimate would keep talking until about 2 s; with one boundary word only, the mouth closes after it.
    expect(frames(c, 0, 1200).at(-1)!.jawOpen).toBeLessThan(0.05)
  })

  it('leaving the speaking phase stops the mouth', () => {
    const c = new AvatarController({
      style: 'friendly',
      reducedMotion: false,
      random: seeded(2),
    })
    c.setPhase('speaking', 0)
    c.sentence('A long sentence with many words that keeps going for a while.', 0)
    frames(c, 0, 300)
    c.setPhase('listening', 316)
    expect(frames(c, 316, 600).at(-1)!.jawOpen).toBeLessThan(0.05)
  })

  it('listening: leans forward and nods while the candidate talks', () => {
    const c = new AvatarController({
      style: 'friendly',
      reducedMotion: false,
      random: seeded(2),
    })
    c.setPhase('listening', 0)
    let maxPitch = 0
    for (let t = 0; t < 12_000; t += 16) {
      if (t % 400 === 0) c.candidateHeard(t)
      maxPitch = Math.max(maxPitch, c.frame(t).headPitch)
    }
    expect(c.frame(12_016).lean).toBeGreaterThan(0.9)
    expect(maxPitch).toBeGreaterThan(0.1)
  })
})
