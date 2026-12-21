import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm'
import { useEffect, useState } from 'react'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export type VrmState = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; vrm: VRM }

const LOADING: VrmState = { status: 'loading' }

/** Loads `/avatars/<key>.vrm`, and frees its meshes and textures when the key changes or the stage goes away. */
export function useVrm(avatarKey: string): VrmState {
  const [result, setResult] = useState<{ key: string; state: VrmState }>({ key: avatarKey, state: LOADING })

  useEffect(() => {
    let gone = false
    let loaded: VRM | undefined
    const fail = (error: unknown) => {
      if (gone) return
      console.warn('[callcoach] avatar model unavailable', error)
      setResult({ key: avatarKey, state: { status: 'failed' } })
    }
    const loader = new GLTFLoader()
    loader.register((parser) => new VRMLoaderPlugin(parser))
    loader.load(`/avatars/${encodeURIComponent(avatarKey)}.vrm`, (gltf) => {
      const vrm = gltf.userData.vrm as VRM | undefined
      if (!vrm) return fail(new Error('not a VRM model'))
      if (gone) return VRMUtils.deepDispose(vrm.scene)
      VRMUtils.rotateVRM0(vrm)
      // Skinned meshes move outside their resting bounds, so they must not be culled by them.
      vrm.scene.traverse((object) => {
        object.frustumCulled = false
      })
      loaded = vrm
      setResult({ key: avatarKey, state: { status: 'ready', vrm } })
    }, undefined, fail)

    return () => {
      gone = true
      if (loaded) VRMUtils.deepDispose(loaded.scene)
    }
  }, [avatarKey])

  return result.key === avatarKey ? result.state : LOADING
}
