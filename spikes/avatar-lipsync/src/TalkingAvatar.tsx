import { TalkingHead } from '@met4citizen/talkinghead'
import { LipsyncEn } from '@met4citizen/talkinghead/modules/lipsync-en.mjs'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'

interface Props {
  url: string
  body: 'F' | 'M'
  onReady: (head: TalkingHead | null) => void
  onError: (message: string) => void
}

/**
 * Puts a TalkingHead avatar into the R3F scene using TalkingHead's avatarOnly mode:
 * TalkingHead adds its armature to our scene and we drive animate() from R3F's frame loop.
 */
export function TalkingAvatar({ url, body, onReady, onError }: Props) {
  const { scene, camera, gl } = useThree()
  const headRef = useRef<TalkingHead | null>(null)

  useEffect(() => {
    let cancelled = false
    const head = new TalkingHead(gl.domElement.parentElement ?? document.body, {
      avatarOnly: true,
      avatarOnlyScene: scene,
      avatarOnlyCamera: camera,
      // TalkingHead's own loader builds the module path at runtime, which a production build cannot
      // follow, so import the English processor statically and register it ourselves.
      lipsyncModules: [],
      lipsyncLang: 'en',
    })
    head.lipsync.en = new LipsyncEn()
    head
      .showAvatar({ url, body, lipsyncLang: 'en', avatarMood: 'neutral' })
      .then(() => {
        if (cancelled) return
        head.start()
        headRef.current = head
        onReady(head)
      })
      .catch((e: unknown) => {
        if (!cancelled) onError(e instanceof Error ? e.message : String(e))
      })
    return () => {
      cancelled = true
      headRef.current = null
      onReady(null)
      head.dispose()
    }
  }, [url, body, scene, camera, gl, onReady, onError])

  useFrame((_, delta) => {
    headRef.current?.animate(delta * 1000)
  })
  return null
}

/** Reports frames per second twice a second. */
export function FpsProbe({ onFps }: { onFps: (fps: number) => void }) {
  const frames = useRef(0)
  const since = useRef(0)
  useFrame(() => {
    frames.current++
    const now = performance.now()
    if (since.current === 0) {
      since.current = now
    } else if (now - since.current >= 500) {
      onFps(Math.round((frames.current * 1000) / (now - since.current)))
      frames.current = 0
      since.current = now
    }
  })
  return null
}
