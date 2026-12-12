# ADR 0002: Phase 0 spike results

- **Status:** IN PROGRESS. Spikes are built and their offline checks pass. Browser speech is partly measured. Gemini measured 2026-12-09; avatar checks need a GLB.
- **Date:** 2026-12-08
- **Related:** [ADR 0003](0003-zero-cost-stack.md) (zero-cost stack), [ARCHITECTURE.md](../ARCHITECTURE.md) §3.2–3.4, §11, §13 (D2, D3, D5); [spikes/README.md](../../spikes/README.md)

## Context

Phase 0 checks the assumptions that would be costly to discover late, for the zero-cost stack of ADR 0003:
how fast the Gemini free tier replies and whether it follows the control-line format (D2); whether browser speech
works on this machine; and whether TalkingHead (D5) works inside React Three Fiber with lip sync driven by
`speechSynthesis` boundary events.

## Found while building the spikes

| # | Finding | Evidence | Consequence |
|---|---|---|---|
| F1 | TalkingHead adds streamed word times to the stream's start, so `wtimes` must be relative to the first word. `streamAudio` accepts words **without audio**. | `_processLipsyncData` and `streamAudio` in `talkinghead.mjs` 1.8.2 | Boundary-event words can drive lip sync with no audio stream (`browserSpeech.ts`). |
| F2 | TalkingHead loads lip-sync language modules with a runtime-built `import()` path, which **a production Vite build cannot follow**. | Build output before and after the fix | Import `LipsyncEn` statically, pass `lipsyncModules: []`, set `head.lipsync.en`. Carry into the real frontend. |
| F3 | In dev, TalkingHead must be excluded from Vite's dependency pre-bundling. | `vite.config.ts`, worklet served with HTTP 200 | Same setting in the real frontend. |
| F4 | avatarOnly mode works against an external `Scene` and `Camera`; the host calls `animate(dtMs)`. English lip sync maps "interview" to `I nn DD E FF I U`. | Browser check | Supports D5. Not yet seen with a real avatar. |
| F5 | TalkingHead 1.8.2 needs `three ^0.186`. | `npm ls` | Pin and upgrade together. |
| F6 | The avatar page bundle is about 1.4 MB minified (390 KB gzip). | `npm run build` | Lazy-load the interview room route. |
| F7 | TalkingHead includes no avatar model. | Package file list | D3 must be settled before Phase 6. |

## Measurements

| Question | Result |
|---|---|
| `speechSynthesis` boundary events on this PC (Chrome 156, Windows) | **Yes: 6 of 6 words** for each local voice tested (Microsoft David, Ravi, Heera). Five English voices available, all local. Measured 2026-12-08. |
| `speechSynthesis` start delay | **~100–140 ms** warm; **681 ms** on the first (cold) call. Warm-up idea: speak a silent utterance when the room opens. |
| `SpeechRecognition` available | **Yes** (Chrome 156). Latency not yet measured (needs a person speaking: spike B "Listen"). |
| Recognition latency, last interim → final | _pending_ |
| Gemini models available to a free key | **68 models** listed (`spikes/gemini-interviewer/out/models.md`). `gemini-2.5-flash` returns 404 "no longer available to new users". Measured 2026-12-09, 3 runs each, 5 s apart, `maxOutputTokens` 400, no thinking config set. |
| Gemini request → first text / first sentence (median ms) | **`gemini-3.5-flash-lite`: 879 / 1253** (3/3 OK). **`gemini-flash-lite-latest`: 874 / 1064** (3/3). `gemini-3.6-flash`: 16 596 / 16 803 (3/3, 10–34 s). `gemini-flash-latest`: ~55 600 (2/3, one 60 s timeout). `gemini-3.8-flash`: 0/3 (HTTP 503 "high demand", one timeout). `gemini-4-hydrogen`: 0/3 (503, or stream ended with no text). The slow Flash models probably spend the time on thinking; not yet retried with a thinking budget of 0. |
| Control line well-formed (per model) | Flash-Lite latest 3/3; 3.5 Flash-Lite 2/3 (one reply cut off mid-sentence with no control line, so the backend must handle a missing line); 3.6 Flash 3/3; Flash latest 2/2. Replies stay in role, one question each, mostly `follow_up`/`next_question`. No 429s. |
| Avatar FPS and lip-sync judgement with a real GLB | _pending_ |

## Decision

**Gemini (decided 2026-12-09, D2):** use Flash-Lite for interview turns **and** for the end-of-interview evaluation
(first sentence ≈1.1–1.3 s, so the spoken reply starts about 1.2–1.5 s after the candidate stops). Pin a versioned ID
(`gemini-3.5-flash-lite`) rather than a `-latest` alias, keep the model ID in configuration, and fall back to
`gemini-flash-lite-latest`, then the free fallback provider, on 503/timeout. Bigger Flash models were too slow or
unavailable and are not used; they were not retried with thinking disabled. The parser must treat a missing or cut-off
control line as `follow_up`. Evaluation quality with Flash-Lite is checked in Phase 7.

_Still pending:_ the silence-timer
default, and whether boundary-event lip sync is accepted. The browser voice side looks viable on this PC: local
voices send word boundaries and start quickly.
