// Minimal types for the parts of @met4citizen/talkinghead 1.8.2 this spike uses.
// Written from the installed modules/talkinghead.mjs (the package ships no types).
declare module '@met4citizen/talkinghead' {
  import type { Camera, Scene } from 'three'

  export interface TalkingHeadOptions {
    avatarOnly?: boolean
    avatarOnlyScene?: Scene
    avatarOnlyCamera?: Camera
    lipsyncModules?: string[]
    lipsyncLang?: string
    modelFPS?: number
    [key: string]: unknown
  }

  export interface AvatarSpec {
    url: string
    body?: 'F' | 'M'
    lipsyncLang?: string
    avatarMood?: string
  }

  export interface StreamOptions {
    sampleRate?: number
    lipsyncType?: 'visemes' | 'blendshapes' | 'words'
    lipsyncLang?: string
    waitForAudioChunks?: boolean
    gain?: number
  }

  export interface StreamChunk {
    audio?: ArrayBuffer
    words?: string[]
    wtimes?: number[]
    wdurations?: number[]
  }

  export class TalkingHead {
    constructor(node: HTMLElement, opt?: TalkingHeadOptions)
    /** Lip-sync processors by language; filled by lipsyncModules (dynamic import) or by hand. */
    lipsync: Record<string, unknown>
    showAvatar(avatar: AvatarSpec, onprogress?: ((e: ProgressEvent) => void) | null): Promise<void>
    start(): void
    stop(): void
    dispose(): void
    /** In avatarOnly mode: milliseconds since the previous frame. */
    animate(dtMs: number): void
    setMood(mood: string): void
    playGesture(name: string, dur?: number, mirror?: boolean, ms?: number): void
    streamStart(
      opt?: StreamOptions,
      onAudioStart?: (() => void) | null,
      onAudioEnd?: (() => void) | null,
      onSubtitles?: ((text: string) => void) | null,
    ): Promise<void>
    streamAudio(chunk: StreamChunk): void
    streamNotifyEnd(): void
    streamStop(): void
  }
}

declare module '@met4citizen/talkinghead/modules/lipsync-en.mjs' {
  export class LipsyncEn {}
}
