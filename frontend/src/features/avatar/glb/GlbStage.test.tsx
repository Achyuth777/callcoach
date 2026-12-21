import { render, screen, waitFor } from '@testing-library/react'
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Object3D, Texture, Vector3 } from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AvatarController } from '../avatarController'
import { applyPose, prepare } from './glbRig'
import GlbStage from './GlbStage'

const loader = vi.hoisted(() => ({ load: vi.fn() }))

// jsdom has no WebGL: the canvas is left out, and the loader is scripted.
vi.mock('@react-three/fiber', () => ({ Canvas: () => null, useFrame: () => {}, useThree: () => ({}) }))
vi.mock('../webgl', () => ({ webglAvailable: () => true }))
vi.mock('three/examples/jsm/loaders/GLTFLoader.js', () => ({
  GLTFLoader: class {
    load = loader.load
  },
}))

const controller = () => new AvatarController({ style: 'friendly', reducedMotion: false })
const stage = (key = 'alex') => <GlbStage controller={controller()} avatarKey={key} label="Alex, your interviewer" />

/** A tiny stand-in: a head, two arms held out, and a face with a few morph targets. */
function model() {
  const scene = new Group()
  const named = (name: string, x: number, y: number, parent: Object3D = scene) => {
    const node = new Object3D()
    node.name = name
    node.position.set(x, y, 0)
    parent.add(node)
    return node
  }
  const head = named('Head', 0, 1.6)
  const leftArm = named('LeftArm', 0.2, 1.4)
  const leftElbow = named('LeftForeArm', 0.3, 0, leftArm)
  const face = new Mesh(new BoxGeometry(), new MeshStandardMaterial({ map: new Texture() }))
  face.morphTargetDictionary = { jawOpen: 0, eyeBlinkLeft: 1, eyesClosed: 2 }
  face.morphTargetInfluences = [0, 0, 0]
  scene.add(face)
  return { scene, head, leftArm, leftElbow, face }
}

afterEach(() => {
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe('GlbStage', () => {
  it('is one labelled picture, and loads the model for the persona', () => {
    render(stage('priya'))
    expect(screen.getByRole('img', { name: 'Alex, your interviewer' })).toBeInTheDocument()
    expect(loader.load.mock.calls[0][0]).toBe('/avatars/priya.glb')
  })

  it('shows the portrait, without crashing, when the model cannot be loaded', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    loader.load.mockImplementation((_url, _done, _progress, fail) => queueMicrotask(() => fail(new Error('404'))))
    render(stage())
    await waitFor(() => expect(console.warn).toHaveBeenCalled())
    expect(screen.getByRole('img', { name: 'Alex, your interviewer' }).querySelector('img')).not.toBeNull()
  })

  it('frees the model on unmount', () => {
    const { scene, face } = model()
    const freed = vi.spyOn(face.geometry, 'dispose')
    const texture = vi.spyOn((face.material as MeshStandardMaterial).map!, 'dispose')
    loader.load.mockImplementation((_url, done) => done({ scene }))
    const { unmount } = render(stage())
    expect(freed).not.toHaveBeenCalled()
    unmount()
    expect(freed).toHaveBeenCalled()
    expect(texture).toHaveBeenCalled()
  })

  it('frees a model that arrives after the stage has gone', () => {
    const { scene, face } = model()
    const freed = vi.spyOn(face.geometry, 'dispose')
    const { unmount } = render(stage())
    unmount()
    loader.load.mock.calls[0][1]({ scene })
    expect(freed).toHaveBeenCalled()
  })
})

describe('the rig', () => {
  const pose = { ...controller().frame(0), jawOpen: 1, lidClose: 1, headYaw: 0.2 }

  it('lowers an outstretched arm', () => {
    const { scene, leftArm, leftElbow } = model()
    prepare(scene)
    scene.updateMatrixWorld(true)
    const elbow = leftElbow.getWorldPosition(new Vector3()).sub(leftArm.getWorldPosition(new Vector3()))
    expect(elbow.y).toBeLessThan(-0.25)
    expect(elbow.x).toBeGreaterThan(0)
  })

  it('moves the mouth, eyes and head', () => {
    const { scene, head, face } = model()
    applyPose(prepare(scene), pose, false, 1)
    expect(face.morphTargetInfluences![0]).toBeGreaterThan(0.2)
    expect(face.morphTargetInfluences![1]).toBeCloseTo(1)
    expect(face.morphTargetInfluences![2]).toBe(0)
    expect(head.quaternion.y).toBeGreaterThan(0)
  })

  it('adds movement to the weights the model was saved with', () => {
    const { scene, face } = model()
    face.morphTargetInfluences![0] = 0.5
    applyPose(prepare(scene), { ...pose, jawOpen: 0 }, false, 1)
    expect(face.morphTargetInfluences![0]).toBeCloseTo(0.5)
  })

  it('with reduced motion holds still, keeping blinks and a smaller mouth', () => {
    const { scene, head, face } = model()
    applyPose(prepare(scene), pose, true, 1)
    expect(head.quaternion.y).toBe(0)
    expect(face.morphTargetInfluences![1]).toBeCloseTo(1)
    expect(face.morphTargetInfluences![0]).toBeLessThan(0.15)
  })
})
