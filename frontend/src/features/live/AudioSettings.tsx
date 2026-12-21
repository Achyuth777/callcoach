import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { PauseSetting } from './AnswerArea'
import type { TurnTiming } from './responseTiming'
import { TimingPanel } from './RoomStatus'
import { reducesMotion, type VoiceSettings } from './voice/voiceSettings'

/** The dock's "Audio settings": everything that is set once and then left alone. Escape or a click outside closes it. */
export function AudioSettings({ speechSupported, timings, ...voice }: VoiceControlsProps & {
  speechSupported: boolean
  timings: TurnTiming[]
}) {
  const [open, setOpen] = useState(false)
  const [diagnostics, setDiagnostics] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    panel.current?.focus()
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !open) return
    setOpen(false)
    trigger.current?.focus()
  }

  return (
    <div ref={root} onKeyDown={onKeyDown}>
      <button ref={trigger} type="button" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}
        className="rounded-full border border-white/25 bg-white/5 px-5 py-3 text-sm hover:bg-white/15">
        Audio settings
      </button>
      {open && (
        // Placed against the dock, not the button, so that it stays on screen wherever the button wraps to.
        <div ref={panel} id={id} role="dialog" aria-label="Audio settings" tabIndex={-1}
          className="absolute bottom-full left-1/2 mb-3 flex max-h-[60vh] w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 flex-col gap-3 overflow-y-auto rounded-3xl border border-white/15 bg-ink p-5 text-left text-sm shadow-[0_20px_50px_rgb(0_0_0/0.6)]">
          <VoiceControls {...voice} />
          {speechSupported && <PauseSetting settings={voice.settings} onChange={voice.onChange} />}
          <label className="flex min-h-6 items-center gap-2 border-t border-white/10 pt-3">
            <input type="checkbox" checked={diagnostics} onChange={(e) => setDiagnostics(e.target.checked)} />
            Show diagnostics
          </label>
          {diagnostics && (timings.length > 0
            ? <TimingPanel timings={timings} />
            : <p className="text-silver">Response times appear after your first answer.</p>)}
        </div>
      )}
    </div>
  )
}

interface VoiceControlsProps {
  settings: VoiceSettings
  onChange: (next: VoiceSettings) => void
  voices: SpeechSynthesisVoice[]
  /** The voice in use when "Automatic" is selected. */
  chosen: SpeechSynthesisVoice | null
  unsupported: boolean
}

function VoiceControls({ settings, onChange, voices, chosen, unsupported }: VoiceControlsProps) {
  return (
    <div className="flex flex-col gap-2">
      <label className="flex min-h-6 items-center gap-2">
        <input type="checkbox" checked={settings.enabled} disabled={unsupported}
          onChange={(e) => onChange({ ...settings, enabled: e.target.checked })} />
        Speak the interviewer's replies
      </label>
      {settings.enabled && !unsupported && (
        <label className="flex min-h-6 items-center gap-2">
          <input type="checkbox" checked={settings.showCaptions}
            onChange={(e) => onChange({ ...settings, showCaptions: e.target.checked })} />
          Show captions
        </label>
      )}
      <label className="flex min-h-6 items-center gap-2">
        <input type="checkbox" checked={settings.showAvatar}
          onChange={(e) => onChange({ ...settings, showAvatar: e.target.checked })} />
        Show the interviewer
      </label>
      {settings.showAvatar && (
        <label className="flex min-h-6 items-center gap-2">
          <input type="checkbox" checked={reducesMotion(settings)}
            onChange={(e) => onChange({ ...settings, reduceMotion: e.target.checked })} />
          Reduce motion
        </label>
      )}
      {settings.enabled && !unsupported && voices.length > 0 && (
        <label className="flex min-h-6 items-center gap-2">
          Voice
          <select value={settings.voiceURI ?? ''} onChange={(e) => onChange({ ...settings, voiceURI: e.target.value || null })}
            className="min-w-0 max-w-48 rounded-lg border border-white/30 bg-ink px-2 py-1 text-sm">
            <option value="">Automatic{chosen ? ` (${chosen.name})` : ''}</option>
            {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}
          </select>
        </label>
      )}
    </div>
  )
}
