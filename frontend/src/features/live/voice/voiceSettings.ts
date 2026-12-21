import { useEffect, useState } from 'react'

/** The candidate's voice choices, kept in this browser only (nothing about voices is sent to the server). */
export interface VoiceSettings {
  /** Speak the interviewer's replies; off means captions only. */
  enabled: boolean
  /** A voice the candidate picked, by `voiceURI`; null means the persona's preferred voice. */
  voiceURI: string | null
  /** Answer by speaking (browser speech recognition) or by typing (FR-28). */
  answerMode: 'speech' | 'typed'
  /** Silence that ends a spoken answer (FR-21). */
  silenceMs: number
  /** Show both sides as text while speaking (FR-22). Ignored when replies are not spoken. */
  showCaptions: boolean
  /** Show the animated interviewer; off for slow graphics or by preference. */
  showAvatar: boolean
  /** Fewer avatar gestures, no idle sway (PRD §10). Null follows the system's reduced-motion setting. */
  reduceMotion: boolean | null
}

const STORAGE_KEY = 'callcoach.voice.v1'
export const SILENCE_CHOICES_MS = [1200, 1500, 2500, 4000] as const
export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  enabled: true,
  voiceURI: null,
  answerMode: 'speech',
  silenceMs: 1500,
  showCaptions: true,
  showAvatar: true,
  reduceMotion: null,
}

export function loadVoiceSettings(storage: Storage | undefined = globalThis.localStorage): VoiceSettings {
  try {
    const raw = storage?.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_VOICE_SETTINGS
    const value = JSON.parse(raw) as Partial<VoiceSettings>
    return {
      enabled: typeof value.enabled === 'boolean' ? value.enabled : DEFAULT_VOICE_SETTINGS.enabled,
      voiceURI: typeof value.voiceURI === 'string' ? value.voiceURI : null,
      answerMode: value.answerMode === 'typed' ? 'typed' : 'speech',
      silenceMs: (SILENCE_CHOICES_MS as readonly number[]).includes(value.silenceMs as number)
        ? (value.silenceMs as number)
        : DEFAULT_VOICE_SETTINGS.silenceMs,
      showCaptions: typeof value.showCaptions === 'boolean' ? value.showCaptions : true,
      showAvatar: typeof value.showAvatar === 'boolean' ? value.showAvatar : true,
      reduceMotion: typeof value.reduceMotion === 'boolean' ? value.reduceMotion : null,
    }
  } catch {
    return DEFAULT_VOICE_SETTINGS
  }
}

export function saveVoiceSettings(settings: VoiceSettings, storage: Storage | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // storage full or blocked: the choice lasts for this page only
  }
}

/** The voice to use: the one the candidate picked, else the first persona hint the browser has, else the default English voice. */
export function pickVoice(
  voices: SpeechSynthesisVoice[],
  voiceURI: string | null,
  hints: string[],
): SpeechSynthesisVoice | null {
  if (voiceURI) {
    const chosen = voices.find((v) => v.voiceURI === voiceURI)
    if (chosen) return chosen
  }
  for (const hint of hints) {
    const match = voices.find((v) => v.name === hint)
    if (match) return match
  }
  const english = voices.filter(isEnglish)
  return english.find((v) => v.default) ?? english[0] ?? null
}

export function isEnglish(voice: SpeechSynthesisVoice): boolean {
  return voice.lang.toLowerCase().startsWith('en')
}

/**
 * The English voices worth offering. Chrome's "Google …" voices are streamed from Google and can stay silent without
 * reporting an error, so they are left out, unless the browser has no other English voice.
 */
export function usableVoices(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  const english = voices.filter(isEnglish)
  const others = english.filter((v) => !v.name.startsWith('Google '))
  return others.length > 0 ? others : english
}

/** The browser's English voices; Chrome loads them after the page, so this updates on `voiceschanged`. */
export function useEnglishVoices(synth: SpeechSynthesis | undefined = globalThis.speechSynthesis): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => (synth ? usableVoices(synth.getVoices()) : []))
  useEffect(() => {
    if (!synth) return
    const update = () => setVoices(usableVoices(synth.getVoices()))
    update()
    synth.addEventListener('voiceschanged', update)
    return () => synth.removeEventListener('voiceschanged', update)
  }, [synth])
  return voices
}

/** Voice settings that persist across visits. */
export function useVoiceSettings(): [VoiceSettings, (next: VoiceSettings) => void] {
  const [settings, setSettings] = useState(loadVoiceSettings)
  const update = (next: VoiceSettings) => {
    setSettings(next)
    saveVoiceSettings(next)
  }
  return [settings, update]
}

/** The reduced-motion choice in effect: the candidate's own, else the system setting. */
export function reducesMotion(settings: VoiceSettings): boolean {
  if (settings.reduceMotion !== null) return settings.reduceMotion
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}
