import { useEffect, useState } from 'react'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { dispose, prepare, type Rig } from './glbRig'

export type GlbState = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; rig: Rig }

const LOADING: GlbState = { status: 'loading' }

/** Loads `/avatars/<key>.glb`, and frees its meshes and textures when the key changes or the stage goes away. */
export function useGlb(avatarKey: string): GlbState {
  const [result, setResult] = useState<{ key: string; state: GlbState }>({ key: avatarKey, state: LOADING })

  useEffect(() => {
    let gone = false
    let loaded: Rig | undefined
    const fail = (error: unknown) => {
      if (gone) return
      console.warn('[callcoach] avatar model unavailable', error)
      setResult({ key: avatarKey, state: { status: 'failed' } })
    }
    new GLTFLoader().load(`/avatars/${encodeURIComponent(avatarKey)}.glb`, ({ scene }) => {
      if (gone) return dispose(scene)
      loaded = prepare(scene)
      setResult({ key: avatarKey, state: { status: 'ready', rig: loaded } })
    }, undefined, fail)

    return () => {
      gone = true
      if (loaded) dispose(loaded.scene)
    }
  }, [avatarKey])

  return result.key === avatarKey ? result.state : LOADING
}
