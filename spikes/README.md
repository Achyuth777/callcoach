# Phase 0 spikes (zero-cost stack)

Throwaway experiments for the free stack in [ADR 0003](../docs/decisions/0003-zero-cost-stack.md).
Results go into [ADR 0002](../docs/decisions/0002-phase-0-spike-results.md). Nothing here ships.

| Spike | Folder | Answers |
|---|---|---|
| A · Gemini interviewer | `gemini-interviewer/` (Java 17) | Which free Gemini models your key can use; time to first text and first sentence; does the model end with the control line; any free-tier 429s. |
| B · avatar + browser speech | `avatar-lipsync/` (Vite, React, R3F, TalkingHead) | Lip sync from `speechSynthesis` boundary events; recognition latency; FPS; moods and gestures. |

Everything is free: Gemini's free tier, and speech built into Chrome or Edge. No paid services, and no local AI models.

## Spike A: Gemini interviewer

1. Get a free API key at Google AI Studio (no credit card).
2. Copy `.env.example` to `.env` in this folder and set `GEMINI_API_KEY`. `.env` is git-ignored.
3. Run it:

```powershell
cd spikes\gemini-interviewer
.\mvnw.cmd -q exec:java
```

It writes `out/models.md` (models your key can use) and `out/report.md` (median timings, replies, errors).
With the defaults it makes 9 requests, 5 seconds apart, to stay inside free-tier limits.
Unit tests (no network): `.\mvnw.cmd test`.

## Spike B: avatar + browser speech

```powershell
cd spikes\avatar-lipsync
npm install
npm run dev
```

Open http://localhost:5173 in **Chrome or Edge**, then:

1. Choose an avatar GLB from your disk (Mixamo rig named `Armature`, ARKit + Oculus viseme blend shapes; see D3).
2. Pick a voice, press **Speak**, and watch whether the mouth follows the words. The log shows boundary events
   and the start delay.
3. Press **Listen** and talk. The log shows each final transcript and the time from the last interim result to the final one.
4. Try the moods and gestures, and note the FPS.

Unit tests: `npm test`. Build check: `npm run build`.
