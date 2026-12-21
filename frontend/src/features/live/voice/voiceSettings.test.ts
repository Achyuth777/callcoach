import { describe, expect, it } from 'vitest'
import { fakeVoice } from '../../../test/fakeSpeech'
import { DEFAULT_VOICE_SETTINGS, loadVoiceSettings, pickVoice, saveVoiceSettings, usableVoices } from './voiceSettings'

const andrew = fakeVoice('Microsoft Andrew Online (Natural) - English (United States)')
const david = fakeVoice('Microsoft David - English (United States)', 'en-US', true)
const zira = fakeVoice('Zira', 'en-US')
const hindi = fakeVoice('Hemant', 'hi-IN')

describe('pickVoice', () => {
  it('prefers the voice the candidate picked', () => {
    expect(pickVoice([andrew, david, zira], zira.voiceURI, [andrew.name])).toBe(zira)
  })

  it('otherwise takes the first persona hint the browser has', () => {
    expect(pickVoice([david, andrew], null, ['Missing voice', andrew.name, david.name])).toBe(andrew)
  })

  it('otherwise the default English voice, and never a non-English one', () => {
    expect(pickVoice([hindi, zira, david], 'uri:gone', [])).toBe(david)
    expect(pickVoice([hindi], null, [])).toBeNull()
  })
})

describe('voice settings storage', () => {
  it('round-trips and ignores bad data', () => {
    const storage = new Map<string, string>()
    const fake = {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => void storage.set(k, v),
    } as Storage
    expect(loadVoiceSettings(fake)).toEqual(DEFAULT_VOICE_SETTINGS)
    const custom = { enabled: false, voiceURI: 'uri:Zira', answerMode: 'typed', silenceMs: 2500, showCaptions: false, showAvatar: false, reduceMotion: true } as const
    saveVoiceSettings(custom, fake)
    expect(loadVoiceSettings(fake)).toEqual(custom)
    storage.set('callcoach.voice.v1', '{"answerMode":"shout","silenceMs":7}')
    expect(loadVoiceSettings(fake)).toEqual(DEFAULT_VOICE_SETTINGS)
    storage.set('callcoach.voice.v1', '{not json')
    expect(loadVoiceSettings(fake)).toEqual(DEFAULT_VOICE_SETTINGS)
  })
})

describe('usableVoices', () => {
  const voice = (name: string, lang = 'en-US') => ({ name, lang }) as SpeechSynthesisVoice

  it('leaves out Google voices, which can be silent, and other languages', () => {
    const list = [voice('Google US English'), voice('Microsoft Zira'), voice('Microsoft Hedda', 'de-DE')]
    expect(usableVoices(list).map((v) => v.name)).toEqual(['Microsoft Zira'])
  })

  it('keeps them when there is no other English voice', () => {
    expect(usableVoices([voice('Google US English')])).toHaveLength(1)
  })
})
