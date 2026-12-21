import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AvatarController } from '../avatarController'
import { applyPose } from './vrmPose'
import VrmStage from './VrmStage'

const vrmMocks = vi.hoisted(() => ({ load: vi.fn(), deepDispose: vi.fn(), rotate: vi.fn() }))

// jsdom has no WebGL: the canvas is left out, and the loader is scripted.
vi.mock('@react-three/fiber', () => ({ Canvas: () => null, useFrame: () => {}, useThree: () => ({}) }))
vi.mock('../webgl', () => ({ webglAvailable: () => true }))
vi.mock('three/addons/loaders/GLTFLoader.js', () => ({
  GLTFLoader: class {
    register() {}
    load = vrmMocks.load
  },
}))
vi.mock('@pixiv/three-vrm', () => ({
  VRMLoaderPlugin: class {},
  VRMUtils: { deepDispose: vrmMocks.deepDispose, rotateVRM0: vrmMocks.rotate },
}))

const controller = () => new AvatarController({ style: 'friendly', reducedMotion: false })
const stage = (key = 'alex') => <VrmStage controller={controller()} avatarKey={key} label="Alex, your interviewer" />

afterEach(() => {
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe('VrmStage', () => {
  it('is one labelled picture, and loads the model for the persona', () => {
    render(stage('priya'))
    expect(screen.getByRole('img', { name: 'Alex, your interviewer' })).toBeInTheDocument()
    expect(vrmMocks.load.mock.calls[0][0]).toBe('/avatars/priya.vrm')
  })

  it('shows the portrait, without crashing, when the model cannot be loaded', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vrmMocks.load.mockImplementation((_url, _done, _progress, fail) => queueMicrotask(() => fail(new Error('404'))))
    render(stage())
    await waitFor(() => expect(console.warn).toHaveBeenCalled())
    expect(screen.getByRole('img', { name: 'Alex, your interviewer' }).querySelector('img')).not.toBeNull()
  })

  it('turns an old model to face the camera, and frees it on unmount', () => {
    const vrm = { scene: { traverse: () => {} } }
    vrmMocks.load.mockImplementation((_url, done) => done({ userData: { vrm } }))
    const { unmount } = render(stage())
    expect(vrmMocks.rotate).toHaveBeenCalledWith(vrm)
    expect(vrmMocks.deepDispose).not.toHaveBeenCalled()
    unmount()
    expect(vrmMocks.deepDispose).toHaveBeenCalledWith(vrm.scene)
  })

  it('frees a model that arrives after the stage has gone', () => {
    const { unmount } = render(stage())
    unmount()
    const scene = {}
    vrmMocks.load.mock.calls[0][1]({ userData: { vrm: { scene } } })
    expect(vrmMocks.deepDispose).toHaveBeenCalledWith(scene)
  })
})

describe('applyPose', () => {
  function model() {
    const bones = new Map<string, number[]>()
    const faces = new Map<string, number>()
    const vrm = {
      meta: { metaVersion: '0' },
      humanoid: { getNormalizedBoneNode: (name: string) => ({ rotation: { set: (...v: number[]) => bones.set(name, v) } }) },
      expressionManager: { setValue: (name: string, value: number) => faces.set(name, value) },
    }
    return { vrm: vrm as never, bones, faces }
  }
  const pose = { ...controller().frame(0), jawOpen: 1, lidClose: 1, headYaw: 0.2, breathe: 1 }

  it('moves the mouth, eyes and head, and lowers the arms out of the T-pose', () => {
    const { vrm, bones, faces } = model()
    applyPose(vrm, pose, false)
    expect(faces.get('aa')).toBe(1)
    expect(faces.get('blink')).toBe(1)
    expect(bones.get('head')?.[1]).toBeGreaterThan(0)
    expect(Math.abs(bones.get('leftUpperArm')![2])).toBeGreaterThan(1)
    expect(bones.get('leftUpperArm')![2]).toBe(-bones.get('rightUpperArm')![2])
  })

  it('with reduced motion holds still, keeping blinks and a smaller mouth', () => {
    const { vrm, bones, faces } = model()
    applyPose(vrm, pose, true)
    expect(bones.get('head')?.every((angle) => angle === 0)).toBe(true)
    expect(bones.get('chest')?.every((angle) => angle === 0)).toBe(true)
    expect(faces.get('blink')).toBe(1)
    expect(faces.get('aa')).toBeLessThan(0.5)
  })
})
