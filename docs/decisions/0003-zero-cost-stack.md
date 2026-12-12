# ADR 0003: Zero-cost stack (Gemini free tier + browser speech)

- **Status:** ACCEPTED (user decision, 2026-12-08)
- **Supersedes:** the ElevenLabs and Claude choices in ARCHITECTURE v0.3 (§2, §3, §4, §9, §10, decisions D2 and D6)

## Context

CallCoach must cost nothing to build and use. ElevenLabs' free plan is about 10 minutes of speech a month for non-commercial use, and the Claude API gives only a one-time $5 credit. The user also ruled out AI models running locally (Ollama, Whisper, Kokoro), because they are too slow on this PC.

## Decision

| Job | Choice | Where it runs |
|---|---|---|
| Interviewer and evaluator LLM | **Gemini API, free tier** (Google AI Studio key) | Backend only. The key is in a backend environment variable. |
| Fallback LLM | A second free API (Groq or OpenRouter free models) behind the same interface | Backend, used when Gemini returns 429 or is unavailable |
| Speech recognition | **Web Speech API `SpeechRecognition`**, built into the browser | Browser |
| Interviewer voice | **Web Speech API `speechSynthesis`**, built into the browser | Browser |
| Lip sync | TalkingHead word-based lip sync, timed by `speechSynthesis` `boundary` events (word start); estimated timing when a voice sends no events | Browser |

Consequences for the architecture:
- **No audio passes through the backend.** The live WebSocket carries text only: the final transcript goes up, and interviewer text deltas plus control messages come down. The backend still owns the question plan, the clock, prompts, transcript, limits and evaluation.
- Removed: Scribe and ElevenLabs adapters, the binary audio frame, `AlignmentToWords`, the mic AudioWorklet, provider concurrency limits, and per-call cost estimates. `usage_events` now counts requests and tokens against free-tier limits instead of money.
- Turn-end detection moves to the browser: recognition `end` or a silence timer, plus "I'm done".

## Trade-offs and risks

- **Free-tier limits.** Requests per day are per Google project, shared by all users, and reset at midnight Pacific time. The text-model numbers appear only in AI Studio. Mitigations: per-user daily interview limits, a short interviewer context, the fallback provider, and a clear "daily limit reached" message.
- **Data use.** On the free tier Google may use prompts and outputs to improve its products. The consent text must say so, and the UI must warn users not to share personal data.
- **Browser support.** Chrome and Edge support `SpeechRecognition`; Firefox does not, so it gets a typed-answer mode. Chrome's recognition sends audio to Google's servers. The `boundary` event is "partial" in Chrome, and some voices may not send it, so a timing estimate is the fallback.
- **Voice quality.** Built-in voices sound less natural than ElevenLabs. The voice can be chosen from those the user's system offers.
- **Gemini model IDs and limits change often.** They are configuration, never hard-coded, and the Phase 0 spike lists the models available to the key.

## Verification (Phase 0)

1. Gemini: list the free models available to the key, then measure streaming time to first text and control-line reliability (`spikes/gemini-interviewer`).
2. Browser: recognition latency from end of speech to final result; `speechSynthesis` boundary events in Chrome and Edge on Windows; whether lip sync looks right on TalkingHead (`spikes/avatar-lipsync`).

Sources: [Gemini pricing](https://aistudio.google.com/docs/pricing), [Gemini rate limits](https://aistudio.google.com/docs/rate-limits), [MDN Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API), [MDN boundary event](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisUtterance/onboundary).
