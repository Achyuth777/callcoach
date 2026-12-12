# CallCoach – Architecture

Status: **Built as version 1.** This is the original design; the [decision records](decisions/) say where the code differs · Version 0.4 (zero-cost stack, [ADR 0003](decisions/0003-zero-cost-stack.md)) · Date: 2026-12-08
Product requirements: [PRD.md](PRD.md).

> **v0.4 change:** the project must cost nothing. ElevenLabs and Claude are replaced by the **Gemini API free tier** (backend) and the **browser's Web Speech API** (speech recognition and voice). No audio passes through the backend. See ADR 0003 for the decision and its risks.

---

## 1. Summary

A React + R3F browser app talks to a Spring Boot backend over REST and, during an interview, over **one WebSocket that carries text only**. The browser listens with the built-in Web Speech API (`SpeechRecognition`) and sends the candidate's final transcript to the backend. The backend owns the conversation (question plan, clock, prompts, transcript, limits) and streams the interviewer's reply from the **Gemini API free tier**, with a second free LLM as fallback. The browser speaks the reply with `speechSynthesis`, and the **TalkingHead** library animates a licensed 3D avatar inside our R3F scene: word-based lip sync timed by speech `boundary` events, blinking, eye contact, moods and hand gestures. PostgreSQL stores users, interviews, transcripts, evaluations, progress data and usage.

---

## 2. Verified research (official sources, read 2026-12-08)

| Topic | Verified fact | Source | Consequence |
|-------|---------------|--------|-------------|
| LLM (free) | Gemini API has a **free tier** in Google AI Studio. Free text models include Gemini 3.8 Flash, 3.6 Flash, 3.5 Flash-Lite and Gemini 4 Hydrogen; the top Gemini 4 models are paid only. Free-tier content **is used to improve Google's products**; paid-tier content is not. Rate limits are **per project** (not per key), requests per day reset at midnight Pacific time, and text-model numbers are shown only in AI Studio | aistudio.google.com/docs/pricing, /docs/rate-limits | Model ID and limits are configuration. Per-user daily limits protect the shared project quota. Consent text discloses the data use. |
| Fallback LLM (free) | Groq, OpenRouter (free models, ~50 requests/day), Mistral and Cloudflare Workers AI offer no-card free tiers; limits and model lists change often | Third-party comparisons (OpenRouter blog, others), **re-check on each provider's page before use** | One fallback adapter behind `InterviewerLlm`, chosen in Phase 4. |
| Speech recognition | Web Speech API `SpeechRecognition` (interim and final results). In Chrome, recognition **sends audio to a server** (no offline use); an on-device option exists via `processLocally`. Firefox has no `SpeechRecognition` | MDN Web Speech API | Recognition runs in the browser, so no STT key or cost. Firefox gets typed answers (FR-28). |
| Speech output | `speechSynthesis` with system and browser voices. The `boundary` event gives word or sentence position and elapsed time; support is **partial in Chrome** and full in Edge, Firefox and Safari per caniuse | MDN `boundary` event, caniuse | Word timings for lip sync come from `boundary` events, with an estimate when a voice sends none. **Verify on Windows Chrome and Edge in Phase 0.** |
| Avatar library | **TalkingHead** (MIT, v1.8.1, last commit 2026-11-04): Mixamo-rigged GLB with **52 ARKit + 15 Oculus viseme** blend shapes; moods `neutral, happy, angry, sad, fear, disgust, love, sleep`; gestures `handup, index, ok, thumbup, thumbdown, side, shrug` (custom gestures via bone-rotation templates); eye contact settings; Mixamo FBX animations and poses; **streaming API** `streamStart / streamAudio({audio: PCM16, words, wtimes, wdurations, visemes…}) / streamInterrupt`; built-in English lip sync from word timings; `avatarOnly` mode (marked experimental) to put the avatar in **our own** three.js scene | github.com/met4citizen/TalkingHead | We adopt it rather than building facial animation, gestures and lip-sync scheduling ourselves. |
| Avatar assets | Ready Player Me closed 2026-01-31. **MPFB/MakeHuman**: core assets CC0, commercial and closed-source use allowed (FAQ). **Microsoft RocketBox**: MIT, includes ARKit + Oculus shapes, needs re-rigging (per TalkingHead README). **Avaturn**: claims ARKit + visemes + Mixamo rig; commercial terms not readable (Google Docs). **MetaPerson**: Oculus visemes documented; Pro plan $800/month. Character Creator: licence page 404. Mixamo: site unreadable by fetch; TalkingHead's README states its animations are free for commercial use (confirm with Adobe's terms) | Vendor pages and FAQs | Use a **permissively licensed** model (MPFB or RocketBox) adapted to the TalkingHead spec. See decision D3. |

Alternatives considered:
- **ElevenLabs + Claude** (v0.3 design). Rejected by the zero-cost rule: ElevenLabs' free plan is ~10 min/month, non-commercial; Claude's API has only a one-time $5 credit (ADR 0003).
- **Local models** (Ollama, Whisper, Kokoro/HeadTTS). Rejected by the user: too slow on the target PC.
- **Gemini Live** (free native voice in and out). More natural voice, but more complex and ties the voice to one vendor. Kept as a later upgrade behind the same interfaces.
- **Building our own avatar animation in R3F** (AnimationMixer + blend-shape controller + procedural blink and gaze). Gives full control, but it's ~3–5 extra weeks to reach TalkingHead's current feature set. Kept as the fallback if TalkingHead's experimental `avatarOnly` mode doesn't hold up (Phase 0 spike).

---

## 3. System architecture

```
┌──────────────────────────── Browser: React + TS + Vite + Tailwind + R3F ────────────────────────────┐
│ Mic ─► SpeechRecognition (Web Speech API) ─► SpeechInput (interface)                                  │
│ LiveSession store (Zustand) ◄──── JSON text over WebSocket ────► VoiceOutput (interface)              │
│ REST via TanStack Query                                           └► speechSynthesis + boundary events │
│                                                                      └► AvatarDriver ─► TalkingHead    │
└──────────────────────────────────────┬────────────────────────────────────────────────────────────────┘
           HTTPS REST (session cookie + CSRF)   WSS /api/v1/interviews/{id}/live (text only)
┌──────────────────────────────────────┴───────────────────────────────── Spring Boot backend ─────────┐
│ auth · user · interview · evaluation · progress · usage · common                                      │
│        realtime: LiveInterviewSession (actor + state machine)                                         │
│                     │                                                                                 │
│               InterviewerLlm / EvaluatorLlm     ← ai interfaces                                       │
│               GeminiLlm · fallback free LLM     ← ai adapters                                         │
│ EvaluationService · prompts/ rubrics/ personas/ (versioned files) · UsageMeter · QuotaGuard           │
└──────────────────────┬───────────────────────────────────────────────┬────────────────────────────────┘
               HTTPS stream (x-goog-api-key)                           JDBC
               Gemini API free tier (+ fallback)                   PostgreSQL 18
```

Principles:
- **Single owner of the conversation:** the backend. It owns the transcript, the question plan, the clock, turn state, prompts, metering and limits. The browser never sees an LLM key. Speech runs in the browser through the built-in Web Speech API, which needs no key.
- **AI interfaces:** backend `InterviewerLlm` and `EvaluatorLlm`; frontend `SpeechInput` and `VoiceOutput`. Each has a fake implementation for tests, so a better voice or another LLM can be swapped in later without touching interview logic.
- **Content as versioned files:** prompts, rubrics and personas live in `backend/src/main/resources`. Each interview records the versions it used.
- **One avatar seam in the frontend:** `AvatarDriver` is our interface. TalkingHead sits behind it, so the library can be swapped without touching the interview room.

### 3.1 Live session model: one actor per interview

Many things change a live interview at the same moment: client messages, LLM stream callbacks and timers. Spring's `WebSocketSession.sendMessage` is not thread-safe. So:

- **`SessionRegistry`** keys live sessions by `interviewId`, not by connection. A browser WebSocket *attaches* to a session and *detaches* on disconnect; the session outlives the connection for the 2-minute resume window.
- **Each `LiveInterviewSession` is an actor:** a single serial mailbox. Every event (client message, provider callback, timer tick) is posted to it and handled one at a time, so there are no races on turn state. This works the same on Java 17 and 21.
- **The state machine is a pure function** `(state, event) → (newState, effects)`, unit-tested without sockets. Effects (send to client, call LLM, persist turn) are carried out by the actor.
- **Sends are serialised:** client sends go through `ConcurrentWebSocketSessionDecorator` (send time limit ≈ 5 s, small buffer: text only).
- **The full state × event table** is written in `contracts/realtime-protocol.md` before Phase 4 starts.

### 3.2 Live turn pipeline (half-duplex in v1)

```
LISTENING:  browser SpeechRecognition (continuous, interim results) shows live captions. Each final result
            is a SEGMENT. The browser ends the turn on: (a) "I'm done", or (b) a silence timer since the
            last result (default 1.5 s, configurable). It sends turn.final {text}. Recognition restarts
            automatically if the browser stops it mid-answer. Empty answer → no LLM call; re-prompt.
            ──► THINKING
THINKING:   server saves the candidate turn and streams the LLM reply; text deltas go to the client as
            interviewer.text. The client buffers them into sentences.   ──► INTERVIEWER_SPEAKING
SPEAKING:   the client speaks each sentence with speechSynthesis as soon as it is complete (no waiting
            for the whole reply); recognition is paused (no echo). Turn complete on playback.finished
            or the server watchdog (≈ 110 ms per character + 5 s grace). Stale turnIds are ignored.
            ──► LISTENING
any:        pause / end / time limit / LLM control signal → see the state table. A half-spoken
            interviewer turn is saved as spoken text up to the cut.
```

**Who controls the interview.** At session start the server builds a **question plan** (planned topics and questions, stored on the interview) from the type, role, seniority and duration. Each LLM call gets the plan, the current question index and the remaining time. The reply ends with a **control line** that is stripped before it is sent to the client, e.g. `<<follow_up>>`, `<<next_question>>`, `<<wrap_up>>`, `<<end>>`. The server sets `interview_turns.question_index` from it. The server, not the LLM, enforces the soft wrap-up (T − 2 min, told to the LLM) and the hard stop. An unknown or missing control line defaults to `follow_up`.

**Lip sync.** `speechSynthesis` gives no audio stream, so TalkingHead cannot analyse audio. Instead, each `boundary` event (word start, character index) becomes one word passed to `streamAudio({words, wtimes, wdurations})` without audio, with `wtimes` measured from the first word. TalkingHead turns words into visemes (`lipsyncType: "words"`). Duration is estimated from word length until the next boundary arrives. When a voice sends no boundary events, words are scheduled from an estimated speaking rate. The Phase 0 spike checks whether this looks acceptable.

**Latency budget** (end of answer → interviewer starts speaking):

| Step | Estimate |
|------|----------|
| Turn detection (silence timer, or instant with "I'm done") | 0–1.5 s |
| Final recognition result | ~0.2–0.5 s (Chrome server recognition; measured in Phase 0) |
| LLM time to first sentence (Gemini Flash family, free tier) | ~0.5–1.5 s (measured in Phase 0) |
| `speechSynthesis` start | ~0.1–0.3 s |
| **Total** | **≈ 0.8–3.8 s.** "I'm done" keeps it near the low end. **Measured per stage from Phase 4.** |

### 3.3 Session lifecycle and resilience

**Pre-flight before counting anything:** the client checks that speech recognition and synthesis exist (otherwise typed mode). On `session.start` the server checks that the LLM has free quota left today *before* moving the interview from `CREATED` to `IN_PROGRESS`. On failure it stays `CREATED`, nothing is counted, and the client shows "daily limit reached" or "service unavailable, try again".

**Effective duration** = the planned duration, told to the LLM as the real limit.

**Heartbeat:** every 15 s the actor writes `last_heartbeat_at` and `active_seconds`. A sweeper (at startup and every minute) marks `IN_PROGRESS` interviews with no live session and a heartbeat older than 3 min as `ABANDONED`.

**Keep-alive:** application ping/pong every 15 s. `PAUSED` is exempt from the 60 s idle rule but capped at 10 min. Recognition is stopped while paused.

**Reconnect:** a new connection for the same interview takes over (the old socket is closed) and receives a `session.snapshot` (state, transcript so far, timer). If the interviewer was mid-reply when the connection dropped, the reply is finished and saved server-side, then spoken again on resume. The concurrency slot stays reserved through the resume window.

| Failure | Behaviour |
|---------|-----------|
| Recognition errors or is unsupported | Restart once; then offer typed answer (FR-28). `not-allowed` → microphone permission help. |
| LLM no first token within 4–5 s, or 429 (free quota) | One retry with backoff. Then the fallback free LLM, then "Retry question". THINKING is shown throughout; the conversation is kept. |
| Speech synthesis fails or no voice available | That turn finishes as captions-only text; the avatar still animates from estimated timings. |
| Browser disconnects | Session kept 2 min for resume, then `ABANDONED`. |
| Session ended by a provider failure | Minutes for that session are not counted against the user's limit. |
| Evaluation fails | Transient: back to `PENDING` with backoff (max 3 attempts). Terminal: `FAILED` with `error_code`, manual retry endpoint. |

Every failure writes a structured log event with interview ID, stage and provider, so failed sessions are visible in cost and debugging data (FR-61).

### 3.4 Avatar and animation system

```
LiveSession store ──state──► BehaviourController ──► AvatarDriver (interface)
 (LISTENING, THINKING,          rules per state,           │
  SPEAKING, IDLE, persona,      randomised timing,          └─► TalkingHeadDriver
  clause boundaries)            persona intensity                 · streamStart/streamAudio(words only)/streamStop
                                                                  · setMood("neutral"|"happy")
                                                                  · playGesture("index"|"handup"|"side"|…)
                                                                  · makeEyeContact / lookAt
                                                                  · playAnimation(Mixamo FBX: seated idle, nod)
R3F <Canvas>: room set, lights, camera (half-body, seated) ── scene.add(head.armature); useFrame → head.animate(dt)
```

- **Behaviour comes from session state, not from the LLM** (v1). PRD §9 maps each state to a mood, gesture policy and gaze. Gestures fire at some clause starts with randomised probability and cool-down. That's deterministic, cheap and testable. (Later: the LLM can return a small `tone` field per reply to pick smile or neutral.)
- **Lip sync, blinking, eye contact, moods and gestures** come from TalkingHead. **Listening nods and the seated idle** use Mixamo-format clips played through TalkingHead.
- **Avatar spec (asset contract):** GLB, Mixamo-compatible rig named `Armature`, 52 ARKit + 15 Oculus viseme blend shapes, ≤ 15 MB with meshopt compression, seated pose suitable for a desk shot.
- **Reduced motion:** the setting lowers gesture frequency and disables idle sway (PRD §10). It follows the system preference until the candidate changes it (ADR 0007 §7).

---

## 4. Technology choices and trade-offs

| Layer | Choice | Why / trade-off |
|-------|--------|-----------------|
| Backend runtime | Spring Boot 4.2; Java 21 recommended (now 17) | The actor model (§3.1) is correct on both. Java 21 virtual threads make blocking provider I/O cheaper at scale; not required for v1. |
| Real-time server | `spring-boot-starter-websocket`, raw `WebSocketHandler` | A small JSON text protocol; STOMP adds nothing. |
| LLM | Gemini API free tier over REST (streaming SSE) using the JDK `HttpClient`; fallback free LLM behind the same interface | No SDK dependency needed for two endpoints. Evaluator uses Gemini's JSON-schema structured output (verify in Phase 7). Model IDs: configuration (D2). |
| Speech | Browser Web Speech API (`SpeechRecognition`, `speechSynthesis`) behind `SpeechInput` / `VoiceOutput` | Free, no key, no download. Chrome and Edge for voice; typed mode elsewhere. |
| Auth | Spring Security + **server-side sessions** (Spring Session JDBC), HttpOnly SameSite cookie, CSRF | Same-origin app. Revocable sessions, no tokens in JS, and the WebSocket handshake carries the cookie. Replaces the earlier JWT idea (decision D4). |
| Rate limits | Own in-memory token bucket + DB quotas ([ADR 0004](decisions/0004-phase-2-accounts.md)) | A single instance is enough for v1; ~80 lines instead of a dependency. |
| Async jobs | DB-backed job rows. Claim in a short transaction (`FOR UPDATE SKIP LOCKED` → `RUNNING`, lease 5 min, `attempts+1`), call the LLM **outside** any transaction, write results in a second short transaction. The worker is woken in-process when an interview ends; polling is only a safety net | Survives restarts without a queue product, and holds no DB connection during the LLM call. |
| API contract | springdoc-openapi → committed `contracts/openapi.json` → `openapi-typescript` (run via `npx`, [ADR 0005](decisions/0005-phase-3-interview-domain.md)) | One source of truth for REST types. |
| Frontend | React 19, TS, Vite 8, Tailwind 4, React Router, TanStack Query, Zustand | Query for server state; Zustand for high-frequency live state outside React renders. |
| Charts | Own SVG component ([ADR 0008](decisions/0008-phase-7-evaluation.md)) | Progress trends (FR-51) are single lines on a fixed scale; no library needed. |
| 3D | three.js + @react-three/fiber + @react-three/drei | Stack preference. drei for camera, environment, loaders. |
| Avatar | `@met4citizen/talkinghead` in `avatarOnly` mode | Saves weeks. Risk: experimental mode, single maintainer, so it's isolated behind `AvatarDriver`. |
| Tests | JUnit 5, MockMvc, fake provider servers; Vitest + Testing Library; Playwright (Chromium + WebKit) | |

---

## 5. Repository and folder structure

Monorepo with two independent builds (Maven, npm). No Nx or Turborepo: two languages, nothing to orchestrate.

```
CallCoach/
├─ backend/
├─ frontend/
├─ contracts/        openapi.json (generated, committed) · realtime-protocol.md
├─ docs/             PRD.md · ARCHITECTURE.md · PLAN.md · decisions/
├─ spikes/           Phase 0 throwaway code (deleted after the ADR is written)
├─ CLAUDE.md · README.md · .gitignore
```

### 5.1 Backend (`backend/src/main/java/com/callcoach/`)

Package by feature. Each feature has `api/` (controllers + DTOs), `domain/` (entities, logic), `infra/` (repositories, adapters) only where needed. No package-per-layer across the whole app.

```
common/
  error/            GlobalExceptionHandler (exists), domain exceptions → ProblemDetail
  config/           typed @ConfigurationProperties (providers, limits)
  web/              CurrentUser resolver, pagination DTOs
auth/
  api/              AuthController, RegisterRequest, LoginRequest, MeResponse
  SecurityConfig, CsrfConfig, LoginRateLimitFilter
user/
  domain/           User, UserRepository, UserService
interview/
  api/              InterviewController, CreateInterviewRequest, InterviewResponse, TranscriptResponse
  domain/           Interview, InterviewTurn, InterviewStatus, InterviewService
  persona/          PersonaCatalog (loads personas/*.yaml)
realtime/
  LiveInterviewWebSocketHandler, HandshakeInterceptor (session + Origin)
  session/          SessionRegistry, LiveInterviewSession (actor + mailbox), SessionStateMachine (pure),
                    TurnCoordinator (segments, silence timer), PlaybackWatchdog, Heartbeat, AbandonedSessionSweeper
  plan/             QuestionPlanner, ControlLineParser
  protocol/         ClientMessage / ServerMessage (sealed types)
ai/
  llm/              InterviewerLlm, EvaluatorLlm, gemini/GeminiClient, fallback/<provider>Client, FailoverLlm
  prompt/           PromptLoader (versioned templates), PromptVersion
  fake/             FakeInterviewerLlm, FakeEvaluatorLlm (dev + tests)
evaluation/
  api/              EvaluationController, EvaluationReportResponse
  domain/           Evaluation, EvaluationCriterion, RubricLoader, OverallScoreCalculator, EvidenceVerifier
  job/              EvaluationJobWorker (claim → call LLM → store)
  delivery/         DeliveryEstimator (wpm, filler words, pauses from browser speech timing)
progress/
  api/              ProgressController, ProgressResponse
                    ProgressService (read-only queries over evaluations), FocusAreas
usage/
  UsageLedger, LlmBudget, QuotaDay, api/AdminUsageController (/admin/usage)
```

Resources:

```
src/main/resources/
  application.yml
  db/migration/          V1__baseline.sql (exists), V2__users_sessions.sql, V3__interviews.sql, …
  prompts/interviewer/v1/{system.md, opening.md, technical.md, hr.md, behavioural.md, system_design.md,
                          styles.yaml, topics.yaml}   # topics.yaml = question-plan topic bank (ADR 0006)
  prompts/evaluator/v1/{system.md, output-schema.json}
  rubrics/{technical,hr,behavioural,system_design}/v1.yaml
  personas/{alex.yaml, priya.yaml}      # name, preferred voice names, avatar_key, style, intensity
```

### 5.2 Frontend (`frontend/src/`)

Feature folders. Shared UI and infrastructure kept small.

```
app/
  router.tsx, providers.tsx (QueryClient, auth), AppLayout.tsx, ProtectedRoute.tsx
features/
  auth/          LoginPage, RegisterPage, ConsentPage, useAuth
  setup/         InterviewSetupPage, MicCheck, PersonaPicker
  interview-room/
                 InterviewRoomPage, RoomControls (done, pause, end, repeat), Captions, StateBadge
                 useLiveSession (connects socket, drives store), liveSessionStore.ts (Zustand)
  report/        ReportPage (states), ReportView (sections), useEvaluation (polling)
  history/       HistoryPage, InterviewList
  progress/      ProgressPage, TrendChart
avatar/
  AvatarStage.tsx        R3F <Canvas>: room set, lights, camera
  AvatarDriver.ts        our interface (speak stream, setMood, gesture, look, interrupt)
  talkinghead/TalkingHeadDriver.ts
  behaviour/BehaviourController.ts   state → mood/gesture/gaze rules (PRD §9)
speech/
  SpeechInput.ts (interface), webSpeech/WebSpeechInput.ts (SpeechRecognition, restart, silence timer)
  VoiceOutput.ts (interface), webSpeech/WebSpeechVoice.ts (speechSynthesis, sentence queue, boundary → words)
  wordTimings.ts (boundary events / estimates → TalkingHead words, wtimes, wdurations)
live/            (built in Phase 4 as features/live/)
  liveConnection.ts (reconnect, ping), protocol.ts (types per contracts/realtime-protocol.md),
  liveState.ts (reducer), useLiveInterview.ts, InterviewRoomPage.tsx
api/
  client.ts (fetch + CSRF), generated/openapi.d.ts, queries/*.ts
components/      Button, Dialog, Card … (shared UI only)
test/            setup.ts, fixtures, fake socket
public/avatars/  interviewer GLBs (licensed), animations/
```

The milestone 1 draft (`common/error`, `api/health.ts`, `components/BackendStatus`) fits this layout.

---

## 6. Database schema (PostgreSQL 18, Flyway)

Conventions:
- Keys `uuid DEFAULT uuidv7()` (built into PostgreSQL 18; time-ordered, so index-friendly). Child tables with a natural key use a composite primary key.
- `timestamptz DEFAULT now()`; `updated_at` maintained by the application.
- `text` + `CHECK` instead of PG enums.
- Every user-owned row reachable through `user_id`.
- Emails stored lower-cased in `text` with a unique index (no `citext` extension needed).
- Personas, rubrics and prompts are files, so rows store their key and version.
- Reviewed by `ecc:database-reviewer`; its findings are applied below.

```sql
users (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  email text NOT NULL CHECK (email = lower(email)),
  password_hash text NOT NULL, display_name text NOT NULL,
  role text NOT NULL DEFAULT 'USER' CHECK (role IN ('USER','ADMIN')),
  consent_version text, consented_at timestamptz,                 -- FR-2
  daily_interview_limit int NOT NULL DEFAULT 3 CHECK (daily_interview_limit >= 0),   -- protects the free LLM quota
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
)
CREATE UNIQUE INDEX users_email_uq ON users (email);
-- spring_session, spring_session_attributes: Spring Session JDBC standard schema.
-- DELETE /me also deletes the user's rows there (principal_name, no FK) in the same transaction.

interviews (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('TECHNICAL','HR','BEHAVIOURAL','SYSTEM_DESIGN')),
  target_role text NOT NULL CHECK (length(target_role) BETWEEN 1 AND 80),
  seniority text NOT NULL CHECK (seniority IN ('JUNIOR','MID','SENIOR','STAFF')),
  difficulty text NOT NULL CHECK (difficulty IN ('STANDARD','CHALLENGING')),
  persona_key text NOT NULL,
  planned_duration_seconds int NOT NULL CHECK (planned_duration_seconds IN (600,1200,1800,2700)),
  status text NOT NULL DEFAULT 'CREATED'
         CHECK (status IN ('CREATED','IN_PROGRESS','COMPLETED','ABANDONED','FAILED')),
  prompt_version text, llm_model text,             -- set at session start; CHECK: required once not CREATED (ADR 0005)
  question_plan jsonb,                             -- planned topics/questions, written at session start
  effective_duration_seconds int,                  -- min(planned, remaining quota) at start
  started_at timestamptz, ended_at timestamptz,
  last_heartbeat_at timestamptz,                   -- updated every 15 s while live; used by the reaper
  active_seconds int NOT NULL DEFAULT 0 CHECK (active_seconds >= 0),   -- flushed with each heartbeat
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, user_id, type),                      -- target of the composite FK from evaluations
  CHECK ((status = 'CREATED') = (started_at IS NULL)),
  CHECK (ended_at IS NULL OR ended_at >= started_at),
  CHECK ((status IN ('COMPLETED','ABANDONED','FAILED')) = (ended_at IS NOT NULL))
)
CREATE INDEX ON interviews (user_id, created_at DESC, id) INCLUDE (active_seconds);  -- history + daily limit
CREATE INDEX ON interviews (user_id, type, created_at DESC, id);                     -- history filtered by type
CREATE UNIQUE INDEX one_live_interview_per_user ON interviews (user_id) WHERE status = 'IN_PROGRESS';  -- FR-60
CREATE INDEX ON interviews (last_heartbeat_at) WHERE status = 'IN_PROGRESS';         -- reaper

interview_turns (                                   -- immutable once written
  interview_id uuid NOT NULL REFERENCES interviews ON DELETE CASCADE,
  seq int NOT NULL CHECK (seq >= 0),
  speaker text NOT NULL CHECK (speaker IN ('INTERVIEWER','CANDIDATE')),
  text text NOT NULL, question_index int,
  started_offset_ms int, duration_ms int,           -- duration: first to last recognised words (spoken answers)
  start_delay_ms int, long_pauses int,              -- V6, spoken answers only
  word_timings jsonb CHECK (word_timings IS NULL OR jsonb_typeof(word_timings) = 'array'),  -- loaded only by the evaluator
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (interview_id, seq)
)

evaluations (                                       -- also the job row for the evaluation worker
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  interview_id uuid NOT NULL UNIQUE,
  user_id uuid NOT NULL,                            -- denormalised for progress queries, kept consistent by the FK
  interview_type text NOT NULL CHECK (interview_type IN ('TECHNICAL','HR','BEHAVIOURAL','SYSTEM_DESIGN')),
  FOREIGN KEY (interview_id, user_id, interview_type)
          REFERENCES interviews (id, user_id, type) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','RUNNING','COMPLETED','NOT_ENOUGH_TO_EVALUATE','FAILED')),
  attempts int NOT NULL DEFAULT 0, next_attempt_at timestamptz NOT NULL DEFAULT now(),
  lease_expires_at timestamptz,                     -- RUNNING rows past their lease are re-claimed
  rubric_version text, prompt_version text, llm_model text,          -- set when COMPLETED
  overall_score numeric(2,1) CHECK (overall_score BETWEEN 1 AND 5),
  summary text,
  strengths jsonb CHECK (strengths IS NULL OR jsonb_typeof(strengths) = 'array'),
  improvements jsonb CHECK (improvements IS NULL OR jsonb_typeof(improvements) = 'array'),
  questions jsonb CHECK (questions IS NULL OR jsonb_typeof(questions) = 'array'),  -- FR-42 breakdown, read whole
  error_code text, created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz,
  CHECK (status <> 'COMPLETED' OR (overall_score IS NOT NULL AND completed_at IS NOT NULL)),
  CHECK (status <> 'FAILED' OR error_code IS NOT NULL)
)
-- Worker poll: status='PENDING' AND next_attempt_at <= now()  OR  status='RUNNING' AND lease_expires_at < now()
--              ORDER BY next_attempt_at LIMIT n FOR UPDATE SKIP LOCKED.
-- Transient errors go back to PENDING with backoff; FAILED is terminal (after 3 attempts) until a manual retry.
CREATE INDEX ON evaluations (next_attempt_at) WHERE status = 'PENDING';
CREATE INDEX ON evaluations (lease_expires_at) WHERE status = 'RUNNING';
CREATE INDEX ON evaluations (user_id, interview_type, completed_at DESC)
       INCLUDE (interview_id, overall_score, rubric_version) WHERE status = 'COMPLETED';  -- progress, focus areas

evaluation_criteria (
  evaluation_id uuid NOT NULL REFERENCES evaluations ON DELETE CASCADE,
  criterion_key text NOT NULL,                      -- stable key; renames get a new rubric version
  score smallint NOT NULL CHECK (score BETWEEN 1 AND 5),
  evidence jsonb NOT NULL CHECK (jsonb_typeof(evidence) = 'array'),  -- [{quote, turnSeq}], turnSeq validated in the app
  feedback text NOT NULL,
  PRIMARY KEY (evaluation_id, criterion_key)
)
CREATE INDEX ON evaluation_criteria (criterion_key, evaluation_id) INCLUDE (score);    -- trends per criterion

usage_events (                                      -- free-tier quota ledger; contains no personal data
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid REFERENCES users ON DELETE SET NULL,           -- anonymised on account deletion
  interview_id uuid REFERENCES interviews ON DELETE SET NULL,
  provider text NOT NULL CHECK (length(provider) BETWEEN 1 AND 40),          -- e.g. GEMINI, fallback name
  unit text NOT NULL CHECK (unit IN ('INTERVIEW_STARTS','REQUESTS','INPUT_TOKENS','OUTPUT_TOKENS')),  -- starts: daily limit (ADR 0006)
  quantity bigint NOT NULL CHECK (quantity >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
)
CREATE INDEX ON usage_events (user_id, unit, created_at);
CREATE INDEX ON usage_events (interview_id);
CREATE INDEX ON usage_events USING brin (created_at);                                  -- admin daily totals (FR-62)
```

Rules that go with the schema:
- **Quota and one live interview:** `POST /interviews` and the WebSocket start lock the user row (`SELECT … FROM users WHERE id = ? FOR UPDATE`), count interviews started today (**Pacific day**, matching Gemini's daily reset) against `daily_interview_limit`, check the global daily request budget, then insert or transition. A unique-index violation on start maps to **409 Conflict**.
- **Heartbeat and reaper:** a live session updates `last_heartbeat_at` and `active_seconds` every 15 s. A scheduled job marks `IN_PROGRESS` interviews with no heartbeat for 3 min as `ABANDONED`, so a server crash never blocks a user.
- **Evaluation integrity:** the evaluation row (`PENDING`) is inserted in the same transaction that ends the interview. `overall_score` is computed **in code** from the criterion scores (deterministic). Evidence quotes are checked against the cited turn (normalised substring match); a failed check triggers one retry, then the quote is dropped. Interviews with fewer than ~150 candidate words get "not enough to evaluate" without an LLM call.
- **Progress** (FR-50–52) is computed from `evaluations` + `evaluation_criteria` with the indexes above. No aggregate tables until volume requires them. Only rubric v1 exists so far; a second version must be marked on the trend charts.
- **History pagination** is offset-based (`page`, `size` ≤ 50) ordered by `(created_at, id)` DESC ([ADR 0005](decisions/0005-phase-3-interview-domain.md)).
- **Deletion:** deleting an interview cascades to its turns and evaluation. Deleting the account cascades to everything personal, deletes Spring Session rows, and keeps `usage_events` anonymised (`user_id` set to NULL) for quota accounting.

---

## 7. API contracts

### 7.1 REST (`/api/v1`, JSON; errors are RFC 9457 Problem Details, already implemented)

| Method & path | Request → Response | Notes |
|---------------|--------------------|-------|
| `GET /auth/csrf` | → `{token, headerName}` | Public |
| `POST /auth/register` | `{email, password, displayName}` → 201 `User` | Public, rate-limited; password ≥ 12 characters |
| `POST /auth/login` | `{email, password}` → 204 + cookie | Public, rate-limited; session ID rotated |
| `POST /auth/logout` | → 204 | |
| `GET /auth/me` | → `User {id, email, displayName, consentRequired}` | |
| `POST /me/consent` | `{consentVersion}` → 204 | FR-2 |
| `DELETE /me` | → 204 | FR-3; deletes everything |
| `GET /me/usage` | → `{day, interviewsToday, dailyInterviewLimit, resetsAt, llmQuotaAvailable}` | FR-13 |
| `GET /admin/usage` | → `{requestsToday, dailyRequestBudget, quotaUsedUp, resetsAt, days[]}` | FR-62; role `ADMIN` only |
| `GET /interview-options` | → types, seniorities, difficulties, durations, personas `[{key, name, style, previewImageUrl}]` | |
| `POST /interviews` | `{type, targetRole, seniority, difficulty, durationMinutes, personaKey}` → 201 `Interview` | Checks quota and consent |
| `GET /interviews?type&page&size` | → `{items: InterviewSummary[], page, size, totalItems, totalPages}`; `overallScore` is null without a finished report | FR-50 |
| `GET /interviews/{id}` | → `Interview` | Not owned → **404** |
| `GET /interviews/{id}/transcript` | → `[{seq, speaker, text, startedOffsetMs}]` | |
| `DELETE /interviews/{id}` | → 204 | Not while `IN_PROGRESS` |
| `GET /interviews/{id}/evaluation` | → 200 `{status, report}`; `report` is null unless `COMPLETED` | FR-40–45; polled; no evaluation → 404 |
| `POST /interviews/{id}/evaluation/retry` | → 202 | Only when `FAILED` (else 409); 5 per hour per user |
| `GET /progress?type` | → `{type, criteria[], interviews: [{interviewId, endedAt, targetRole, seniority, overallScore, scores{key: score}}], focusAreas[]}` | FR-51, FR-52; no type → the latest scored one; at most 50 interviews |
| `GET /actuator/health` | → `{status}` | Exists |

`Report` = `{overallScore, summary, strengths[], improvements[], criteria[{key, label, score, evidence[{quote, turnSeq}], feedback}], questions[{index, question, answerSummary, strongPoints[], missingPoints[], strongerAnswerOutline}], deliveryEstimates{answersMeasured, wordsPerMinute, fillerWordsPerMinute, longPauses, averageStartDelaySeconds} or null (shown as estimates), rubricVersion}`.

### 7.2 Real-time protocol: `WSS /api/v1/interviews/{id}/live`

Handshake: session cookie, allowed `Origin`, the user owns the interview, status `CREATED` or resumable, no other live session.

| Direction | Message | Purpose |
|-----------|---------|---------|
| C→S | `session.start {voiceMode: "speech" \| "typed"}` | Begin; the server greets |
| C→S | `turn.final {text}` | Candidate's answer from browser recognition, ≤ 4,000 characters; only while `LISTENING` |
| C→S | `playback.finished {turnId}` | Audio done → mic reopens |
| C→S | `question.repeat` | FR-29 |
| C→S | `session.pause` / `session.resume` / `session.end` | FR-26 |
| C→S | `answer.text {text}` | Typed fallback (FR-28), ≤ 4,000 characters |
| C↔S | `ping` / `pong` | Every 15 s |
| S→C | `state {value: LISTENING|THINKING|INTERVIEWER_SPEAKING|PAUSED|ENDED}` | UI + avatar behaviour |
| S→C | `transcript.final {turnId, text}` | Candidate turn as saved (live captions are local) |
| S→C | `interviewer.text {turnId, delta}` | Interviewer reply text, spoken by the browser and shown as captions |
| S→C | `interviewer.text_end {turnId, control}` | End of the reply (control line already stripped) |
| S→C | `session.snapshot {state, turns[], elapsedSeconds, remainingSeconds}` | After (re)attach |
| S→C | `timer {elapsedSeconds, remainingSeconds}` | Every 15 s |
| S→C | `error {code, retryable}` | `LLM_UNAVAILABLE`, `DAILY_LIMIT`, `QUOTA_EXCEEDED`, `TIME_LIMIT`, `PROTOCOL` |
| S→C | `session.ended {reason}` | Evaluation queued |

Limits: text messages ≤ 16 KB, token bucket ~5 messages/s with burst 20. `turn.final` outside `LISTENING` is rejected with `PROTOCOL`. Idle disconnect 60 s (not while `PAUSED`, which has a 10 min cap). Hard stop at effective duration + 2 min.

### 7.3 Internal interfaces

```
Backend:  InterviewerLlm.streamReply(InterviewContext, TokenListener) → Cancellable
          EvaluatorLlm.evaluate(Transcript, Rubric)                   → EvaluationResult (schema-validated)
Frontend: SpeechInput  { start(onPartial, onFinal); stop(); supported }
          VoiceOutput  { speak(sentence, onWord, onEnd); cancel(); voices(); supported }
```

---

## 8. Security and privacy

- **Secrets:** `GEMINI_API_KEY`, the fallback provider key and `DB_PASSWORD` only in backend environment variables. Never logged: the key is only sent as an HTTP header, and headers are not logged.
- **Authentication:** BCrypt, session cookie `HttpOnly; Secure; SameSite=Lax`, CSRF on mutating REST calls, Origin check on the WebSocket handshake, session fixation protection.
- **Authorisation:** every query is scoped by `user_id`; other users' resources return 404; one ownership test per endpoint.
- **Abuse and free-quota protection:** per-user limits, one live interview per user (DB unique index), duration hard stop, message size and rate caps, token-bucket limits on auth and evaluation retry.
- **Prompt injection:** transcripts go to the LLM as delimited data. Evaluator output is schema-constrained and every score needs evidence quotes. Candidate text can't change rubric or format.
- **Privacy:** no audio stored or sent to our backend. The consent text states that (a) the browser's speech recognition may send audio to its vendor (Google in Chrome, Microsoft in Edge), and (b) on Gemini's free tier, **Google may use prompts and replies to improve its products**. The UI advises against sharing personal data in answers. Interview and account deletion.

---

## 9. Capacity

Speech runs in each user's browser, so the shared limit is the **Gemini free-tier quota per Google project** (requests per minute and per day, shown in AI Studio). One 30-minute interview needs roughly 25–30 interviewer calls plus one evaluation. The backend enforces a per-user daily interview limit and a global daily request budget below the free quota, and returns "daily limit reached, try again tomorrow" before an interview starts rather than failing mid-interview; the fallback LLM covers short bursts. One backend instance handles v1 comfortably. Horizontal scaling would need sticky WebSocket routing and moving rate limits and jobs to shared storage. Not needed for v1.

---

## 10. Costs: zero (free-tier budget instead)

| Item | Free source | Limit to respect |
|------|-------------|------------------|
| Speech recognition and voice | Browser Web Speech API | None from us; browser vendor terms apply |
| Interviewer and evaluator LLM | Gemini API free tier | Requests per minute and per day per project (AI Studio); ~25–30 calls per 30-minute interview |
| Fallback LLM | A no-card free tier (Groq or OpenRouter free models) | Its own daily cap |
| Avatar | MPFB (CC0) or RocketBox (MIT) | Licence attribution if required |
| Hosting | Runs locally (backend + PostgreSQL + Vite) | Public hosting would cost money and is out of scope |

Every LLM call writes a `usage_events` row (requests and tokens), so the app knows how much free quota is left and can stop new interviews before the cap.

---

## 11. Risks

| # | Risk | L / I | Mitigation |
|---|------|-------|------------|
| R1 | The conversation feels slow | H / H | Speak sentence by sentence as text streams in, a Flash-family model, short context, "I'm done" button. Per-stage timing from Phase 4. |
| R2 | Candidates cut off while thinking | H / H | Generous silence timer (configurable), "I'm done", live captions; recognition auto-restarts. |
| R3 | Interviewer voice picked up by the mic | H / M | Half-duplex, browser echo cancellation, headphones advice in mic check. |
| R4 | TalkingHead `avatarOnly` is experimental; single maintainer ("side project") | M / H | Isolated behind `AvatarDriver`; MIT, so it can be vendored/forked; Phase 0 spike in R3F; fallback is a custom R3F driver (+3–5 weeks). |
| R5 | No suitable licensed realistic avatar | M / H | Decide D3 early. MPFB (CC0) or RocketBox (MIT) adapted to the spec (ARKit + visemes + Mixamo rig), possibly with a Blender artist. Budget 1–2 weeks. |
| R6 | Lip sync from `boundary` events looks off, or a voice sends no events (Chrome support is partial) | H / M | Estimated timing fallback; prefer voices that send events; Phase 0 checks Chrome and Edge on Windows. |
| R7 | Free-tier limits reached, or the free tier changes or ends | H / H | Per-user daily limit, global budget below the cap, fallback provider, model IDs in config, `usage_events` tracking. |
| R8 | Quota abuse by one user exhausting the shared free tier | M / H | Per-user limits, one session per user, hard stops, rate limiting. |
| R15 | Built-in voices sound robotic; recognition only in Chrome/Edge | M / M | Voice picker; typed mode; Gemini Live kept as a later upgrade behind `VoiceOutput`/`SpeechInput`. |
| R9 | Evaluation inconsistency | M / H | Versioned rubrics with anchors, structured output, evidence required, a regression set measuring spread (PRD §4 target). |
| R11 | Browser audio and WebGL differences | M / M | Feature detection; Playwright on Chromium + WebKit; integrated-GPU performance budget. |
| R12 | Privacy: free-tier prompts used by Google; browser recognition sends audio to its vendor | H / H | Consent text, warning not to share personal data, no audio storage, deletion. |
| R14 | Race conditions in the live session (duplicate LLM calls, audio crossing turns) | M / H | Actor per session, pure state machine with a full state × event table, serialised sends. |
| R13 | Mixamo terms not verified from Adobe's own page | L / M | Confirm before shipping; animations can also be hand-made or MIT-licensed. |

---

## 12. Implementation complexity and roadmap

Estimates assume one full-time developer working with Claude Code. They are ranges, not commitments, and get re-estimated after Phase 0.

| Phase | Scope | Done when | Effort |
|-------|-------|-----------|--------|
| **0. Spikes** | (a) Gemini free tier from Java: list models, **measure time to first text**, control-line reliability. (b) Browser: `SpeechRecognition` latency, `speechSynthesis` boundary events → TalkingHead `avatarOnly` lip sync in R3F with a test GLB, gestures, moods, FPS. | ADR 0002 with measured numbers; go/no-go on boundary-event lip sync. | 3–5 days |
| **1. Foundations** | Exists as a draft; create the local DB, `mvnw verify` green, health UP. | Integration tests green. | 0.5 day |
| **2. Accounts** | Security, sessions, CSRF, register/login/logout/me, consent, account deletion, auth UI. | Auth and ownership tests green. | 1 week |
| **3. Interview domain** | Options, create/list/view/delete, transcript, personas catalogue, OpenAPI → TS, setup page, history page. | Ownership tests (other user → 404). | 1 week |
| **4. Text interviewer** | State × event table, session actor + registry, question plan + control line, interviewer prompts, LLM adapter, text-only live session over the WebSocket, resume, heartbeat + sweeper, metering, quotas, concurrency limit, per-stage timing logs. | Full text interview end to end; adapter tests against a fake server. | 1.5–2 weeks |
| **5. Voice** | `SpeechInput`/`VoiceOutput` on the Web Speech API, silence timer, sentence queue, boundary → word timings, half-duplex turns, captions, "I'm done", repeat, voice picker, typed fallback. | Spoken interview works in Chrome and Edge within the latency budget. | 1 week |
| **6. Avatar and behaviour** | Licensed avatar prepared to spec, room scene, `AvatarDriver` + TalkingHead driver, BehaviourController (states, moods, gestures, gaze, nods), reduced motion. | PRD §9 behaviours visible; ≥ 30 fps on integrated GPU. | 2–3 weeks (+ asset work) |
| **7. Evaluation and progress** | Rubrics, evaluator structured output, job worker + retries, delivery estimates, report page, progress summary and trends, focus areas. | Regression spread ≤ 0.5; report ≤ 60 s p90. | 2 weeks |
| **8. Hardening** | Security review, accessibility pass, free-quota behaviour tests, observability, local setup guide. | Findings fixed or recorded. | 1 week |

**Total: roughly 10–13 weeks to a usable v1.** Phases 2–3 can overlap with Phase 0. Avatar asset preparation (D3) should start early, alongside Phase 2.

### ECC agents and skills used per phase

| Area | Agents | Skills / commands |
|------|--------|-------------------|
| Planning and architecture | `ecc:architect`, `ecc:planner`, `ecc:code-architect` | `ecc:plan`, `ecc:search-first`, `ecc:architecture-decision-records`, `ecc:api-design` |
| Backend | `ecc:java-reviewer`, `ecc:database-reviewer`, `ecc:java-build-resolver` | `ecc:springboot-patterns`, `ecc:springboot-tdd`, `ecc:jpa-patterns`, `ecc:postgres-patterns`, `ecc:database-migrations` |
| Frontend and 3D | `ecc:react-reviewer`, `ecc:typescript-reviewer`, `ecc:performance-optimizer`, `ecc:a11y-architect` | `ecc:react-patterns`, `ecc:react-performance`, `ecc:vite-patterns`, `ecc:frontend-a11y`, `impeccable` |
| Security | `ecc:security-reviewer`, `ecc:silent-failure-hunter` | `ecc:springboot-security`, `ecc:security-review`, `/ecc:security-scan` |
| Testing | `ecc:tdd-guide`, `ecc:e2e-runner`, `ecc:pr-test-analyzer` | `ecc:tdd-workflow`, `ecc:e2e-testing`, `ecc:ai-regression-testing`, `ecc:eval-harness` |
| Review | `ecc:code-reviewer` (+ language reviewers) | `/code-review`, `ecc:quality-gate` |
| LLM quota and quality | — | `ecc:cost-aware-llm-pipeline`, `ecc:ai-regression-testing` |

---

## 13. Decisions needed

| ID | Decision | Recommendation |
|----|----------|----------------|
| D1 | Java 21 or stay on 17 | Java 21 when convenient; not blocking (the actor design works on 17) |
| D2 | Which free Gemini model for turns and for evaluation; which fallback provider | **Settled 2026-12-09:** `gemini-3.5-flash-lite` for turns and evaluation, falling back to `gemini-flash-lite-latest` (see [ADR 0002](decisions/0002-phase-0-spike-results.md)). Fallback provider still open. |
| D3 | Avatar source: MPFB (CC0) / RocketBox (MIT) adapted to spec, a commercial vendor (Avaturn, MetaPerson: confirm terms), or a commissioned artist | **Interim, 2026-12-09:** a code-built stylised avatar behind `AvatarDriver` (ADR 0007). Later: MPFB or RocketBox adapted to spec, then TalkingHead (D5) |
| D4 | Server-side sessions instead of JWT | Sessions |
| D5 | Adopt TalkingHead (behind `AvatarDriver`) vs build a custom R3F animation system | Adopt, gated by the Phase 0 spike |
| D6 | ~~ElevenLabs plan~~ | Settled by ADR 0003: zero-cost stack |
