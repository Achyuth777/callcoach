import type { TalkingHead } from '@met4citizen/talkinghead'
import { Canvas } from '@react-three/fiber'
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import { listen, recognitionSupported, speakWithLipSync } from './browserSpeech'
import { FpsProbe, TalkingAvatar } from './TalkingAvatar'

const MOODS = ['neutral', 'happy', 'sad', 'fear', 'angry', 'disgust', 'love', 'sleep']
const GESTURES = ['handup', 'index', 'ok', 'thumbup', 'thumbdown', 'side', 'shrug']
const SAMPLE_LINE =
  'Thanks, that is a good example. You mentioned writing the migration guide together. What changed in how your team reviewed code after that?'

/**
 * Phase 0 · Spike B (zero-cost stack, ADR 0003). Loads an avatar GLB from disk, speaks with the
 * browser's speechSynthesis while TalkingHead lip-syncs from boundary events, and tests the
 * browser's SpeechRecognition. Shows FPS, start delay, boundary-event counts and recognition latency.
 */
export default function App() {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [body, setBody] = useState<'F' | 'M'>('F')
  const [head, setHead] = useState<TalkingHead | null>(null)
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [voiceName, setVoiceName] = useState('')
  const [line, setLine] = useState(SAMPLE_LINE)
  const [fps, setFps] = useState(0)
  const [heard, setHeard] = useState('')
  const [listening, setListening] = useState(false)
  const [log, setLog] = useState<string[]>([])
  const cancelSpeech = useRef<(() => void) | null>(null)
  const recognition = useRef<{ stop: () => void } | null>(null)

  const note = useCallback((text: string) => {
    setLog((l) => [...l.slice(-40), `${new Date().toLocaleTimeString()}  ${text}`])
  }, [])
  const onError = useCallback((m: string) => note(`Avatar error: ${m}`), [note])
  const onReady = useCallback((h: TalkingHead | null) => {
    setHead(h)
    if (h) note('Avatar ready')
  }, [note])

  useEffect(() => {
    const load = () => {
      const english = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'))
      setVoices(english)
      setVoiceName((current) => current || english[0]?.name || '')
    }
    load()
    speechSynthesis.addEventListener('voiceschanged', load)
    return () => speechSynthesis.removeEventListener('voiceschanged', load)
  }, [])

  useEffect(() => () => {
    if (avatarUrl) URL.revokeObjectURL(avatarUrl)
  }, [avatarUrl])

  function pickAvatar(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) setAvatarUrl(URL.createObjectURL(file))
  }

  async function speak() {
    if (!head) return
    cancelSpeech.current?.()
    const voice = voices.find((v) => v.name === voiceName) ?? null
    cancelSpeech.current = await speakWithLipSync(head, line, voice, (s) =>
      note(
        `Spoke in ${s.durationMs} ms · start delay ${s.startDelayMs ?? '–'} ms · boundary events ${s.boundaryEvents}` +
          (s.usedEstimate ? ' · used ESTIMATED timings' : ''),
      ),
    )
  }

  function toggleListen() {
    if (listening) {
      recognition.current?.stop()
      return
    }
    setHeard('')
    recognition.current = listen(
      (text) => setHeard(`… ${text}`),
      (text, latency) => {
        setHeard(text)
        note(`Heard: "${text.trim()}" · last interim → final ${latency ?? '–'} ms`)
      },
      (message) => note(`Recognition error: ${message}`),
      () => {
        setListening(false)
        note('Recognition stopped')
      },
    )
    setListening(recognition.current !== null)
  }

  return (
    <div className="layout">
      <div className="stage">
        <Canvas camera={{ position: [0, 1.62, 1.1], fov: 28 }} onCreated={({ camera }) => camera.lookAt(0, 1.55, 0)}>
          <color attach="background" args={['#1f2328']} />
          <ambientLight intensity={1.5} />
          <directionalLight position={[1, 2, 2]} intensity={2.5} />
          {avatarUrl && <TalkingAvatar url={avatarUrl} body={body} onReady={onReady} onError={onError} />}
          <FpsProbe onFps={setFps} />
        </Canvas>
        <div className="fps">{fps} fps</div>
        <div className="subtitles">{heard}</div>
      </div>

      <aside className="panel">
        <h1>Spike B · avatar + browser speech</h1>

        <label>
          1. Avatar GLB (Mixamo rig "Armature", ARKit + Oculus viseme blend shapes)
          <input type="file" accept=".glb" onChange={pickAvatar} />
        </label>
        <label>
          Body
          <select value={body} onChange={(e) => setBody(e.target.value as 'F' | 'M')}>
            <option value="F">F</option>
            <option value="M">M</option>
          </select>
        </label>

        <h2>2. Interviewer voice (speechSynthesis)</h2>
        <label>
          Voice ({voices.length} English voices)
          <select value={voiceName} onChange={(e) => setVoiceName(e.target.value)}>
            {voices.map((v) => (
              <option key={v.name} value={v.name}>{v.name}{v.localService ? '' : ' (online)'}</option>
            ))}
          </select>
        </label>
        <textarea rows={4} value={line} onChange={(e) => setLine(e.target.value)} />
        <div className="row">
          <button onClick={speak} disabled={!head}>Speak</button>
          <button onClick={() => cancelSpeech.current?.()} disabled={!head}>Stop</button>
        </div>

        <h2>3. Candidate (SpeechRecognition)</h2>
        <div className="row">
          <button onClick={toggleListen} disabled={!recognitionSupported()}>
            {listening ? 'Stop listening' : 'Listen'}
          </button>
          {!recognitionSupported() && <span>Not supported in this browser (use Chrome or Edge)</span>}
        </div>

        <h2>Mood</h2>
        <div className="row">
          {MOODS.map((m) => (
            <button key={m} onClick={() => head?.setMood(m)} disabled={!head}>{m}</button>
          ))}
        </div>

        <h2>Gesture</h2>
        <div className="row">
          {GESTURES.map((g) => (
            <button key={g} onClick={() => head?.playGesture(g)} disabled={!head}>{g}</button>
          ))}
        </div>

        <h2>Log</h2>
        <pre className="log">{log.join('\n')}</pre>
      </aside>
    </div>
  )
}
