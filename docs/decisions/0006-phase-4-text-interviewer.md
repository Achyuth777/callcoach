# ADR 0006: Phase 4 – text interviewer (slices 4.1–4.5)

Date: 2026-12-09 · Status: Accepted (slices 4.1–4.6 done)

## Context
Phase 4 builds the live text interview (ARCHITECTURE §3, §12). This ADR covers the parts that come before the live
session itself: the protocol contract, counting usage, the LLM adapter, and the prompts and question plan.

## Decisions

1. **Protocol contract first.** `contracts/realtime-protocol.md` holds the full state × event table, message types,
   error codes and limits. The session state machine (4.4) must follow it exactly. `turnId` is the turn's `seq`.

2. **The daily limit counts starts, from a ledger.** V4 adds `usage_events` with an `INTERVIEW_STARTS` unit next to
   the LLM units. `InterviewService.start` locks the user row, checks consent and the limit, moves the interview from
   CREATED to IN_PROGRESS, and records the start, all in one transaction. Ledger rows survive deletion (`SET NULL`),
   so deleting an interview no longer gives back a slot (the known limit in ADR 0005 is fixed). Creating an interview
   is still checked, so the setup page can warn early, but it costs nothing. If another interview is already live,
   the `one_live_interview_per_user` index rejects the start and the user gets 409.

3. **LLM adapter: JDK HTTP client, no SDK.** `GeminiInterviewerLlm` streams `streamGenerateContent?alt=sse` using
   `java.net.http`. The key goes only in the `x-goog-api-key` header and is never logged (`toString` hides it).
   - Retry policy: no text within 5 s, a 429, a 5xx or an I/O error before any text means one retry on the primary
     model, then the fallback model (`gemini-flash-lite-latest`). A 404 (model retired) goes straight to the fallback.
     Other 4xx errors fail at once.
   - Once text has been streamed, a failure is reported with the partial text and is never retried, so the candidate
     never hears a sentence twice.
   - Timeouts close the response body, because a blocked read ignores interrupts (found in tests).
   - A fixed pool of 8 workers caps concurrent calls.
   - With no key, the app still starts: it logs a warning and fails each call with `NOT_CONFIGURED` (the client sees
     `LLM_UNAVAILABLE`).
   - `LLM_PROVIDER=fake` selects `FakeInterviewerLlm`, which streams labelled placeholder replies for local UI work.
   - Tests run against a JDK `HttpServer`: no network, key or quota.

4. **The control line defaults to `follow_up`.** `ControlLineFilter` (ported from the spike) strips the control line
   from the stream. A missing, unknown or malformed line counts as `follow_up`, and `controlPresent()` is logged so we
   can watch how well the prompt is followed.

5. **Prompts are files; the plan uses no LLM call.** `prompts/interviewer/v1/` holds:
   - `system.md`, a template with strict `{{placeholders}}`: a missing value fails at startup or in tests, never
     mid-interview;
   - the type guidance files, `styles.yaml` (one entry per persona style) and `opening.md`;
   - `topics.yaml`, the topic bank.

   `QuestionPlanner` picks about one topic per 5 minutes plus one (10 min: 3, 20: 5, 30: 7, 45: 10). It always
   starts with the type's first topic and shuffles the rest with the interview id as the seed, so a resumed session
   rebuilds the same plan. System design topics keep their order, because they are stages of one design discussion.
   The system prompt is rendered for every call, with the current topic, the time left and a wrap-up instruction.
   Candidate turns are framed as answers, not instructions. The typed target role is flattened to one line and
   quoted. The prompt version `interviewer-v1` is stored on the interview.

6. **A pure state machine with an actor around it (4.4).**
   - `SessionStateMachine.apply(model, event)` returns the new model plus a list of effects, with no I/O. It is
     the contract's table in code, and `SessionStateMachineTest` covers it row by row.
   - `InterviewSession` is the actor: one serial mailbox (`SerialExecutor` on a shared pool of 8 threads) carries
     out the effects.
   - LLM callbacks are tagged with a call number, so callbacks from a cancelled call are dropped. Watchdogs carry a
     generation number, so a stale watchdog cannot cut a repeated question short.
   - The clock counts active time only (pauses excluded). The soft wrap-up and hard stop are timers that are set
     again on resume.
   - An unexpected error ends the session as `FAILED` and sends the client an `INTERNAL` error.
   - `SessionRegistry` keeps one session per interview and caps live sessions at `max-sessions` (50, giving
     `SERVER_BUSY`). Resuming is never refused.
   - Contract additions: `reply.retry`, so a failed reply is retried without saving the answer twice, and the error
     codes `ANOTHER_INTERVIEW_LIVE` and `INTERNAL`.
   - Turn persistence (`JdbcSessionStore`) moved here from 4.5, because the actor needs a real store to run in the
     app. `LiveSessionIT` runs a whole session on real threads against PostgreSQL with the fake LLM.

7. **Plain WebSocket, checked at the handshake (4.5).** `spring-boot-starter-websocket` (Spring's own module; no
   STOMP or SockJS) serves `/api/v1/interviews/{id}/live`.
   - The session cookie authenticates the socket. The allowed-origins list (`ALLOWED_ORIGINS`) blocks cross-site
     WebSocket hijacking, which CSRF tokens can't cover for a GET upgrade.
   - A handshake interceptor checks ownership (404), status (409) and capacity (503). The session is opened only
     once the socket is connected, so a failed handshake never leaves a session behind.
   - Limits per socket: 16 KB frames, 60 s idle, about 5 messages/s with bursts of 20. They are set on each socket,
     not through a container bean, which would break the mock-servlet tests.
   - Sends go through `ConcurrentWebSocketSessionDecorator` (10 s, 512 KB).
   - A live session writes `last_heartbeat_at` every 15 s, even while paused. `InterviewSweeper` runs every minute
     and abandons IN_PROGRESS interviews with no live session here and no heartbeat for 3 min. Without it, a crash
     would block the user from starting any other interview.
   - Vite proxies the socket in development (`ws: true`).
8. **Frontend room (4.6).** `/interviews/:id/live`, code in `frontend/src/features/live/`.
   - `protocol.ts` types the messages; `liveConnection.ts` owns the socket. It pings every 15 s and reconnects
     with backoff (1, 2, 4… up to 10 s) until the 2-minute resume window has passed. It never reconnects after
     close codes 1000 or 4001, or after `session.ended`.
   - The browser can't read a refused handshake's status code, so the room first loads the interview over REST.
     If the interview has ended, it shows that and opens no socket.
   - The socket opens one tick after mount. React StrictMode mounts twice in development, and two sockets for one
     interview replace each other (4001). This was seen in the browser, not in theory.
   - A pure reducer (`liveState.ts`) turns server messages into page state. The server's snapshot is the truth
     on every connect; the local 1 s clock only fills gaps between `timer` messages, and only while connected
     and not paused.
   - There is no voice yet, so the page sends `playback.finished` as soon as `interviewer.text_end` arrives.
     After a reconnect into INTERVIEWER_SPEAKING it sends it for the last interviewer turn. Phase 5 sends it when
     the voice finishes.
   - A repeated question (same `turnId` after its end) replaces the text instead of being appended to it.
   - "Try again" (`reply.retry`) appears only after `LLM_UNAVAILABLE` while LISTENING. Ending asks for confirmation.
   - Local runs without a Gemini key use the `backend-fake-llm` launch config (`LLM_PROVIDER=fake`).
9. **Interviewer voice (Phase 5.1, 2026-12-09).** Code in `frontend/src/features/live/voice/`.
   - `SentenceBuffer` cuts streamed text into sentences: an end mark followed by a capital, digit or quote, or a
     new line. Pieces are capped at 200 characters, because Chrome may stop long utterances.
   - `InterviewerVoice` speaks each sentence as soon as it is complete. It reports a turn as spoken, and the page
     sends `playback.finished`, only after the last sentence ends.
   - Each utterance also has a timeout (5 s + 120 ms per character), in case a browser never fires `end`.
   - Pause, end, leaving the page or a new turn cancel the speech. A turn that ended and streams again is a
     repeat, and is spoken again.
   - On a reconnect into INTERVIEWER_SPEAKING the current turn is spoken again, as the contract says.
   - Fallback to text (FR-28):
     - No `speechSynthesis`: replies appear as text only.
     - `not-allowed` (no click on the page yet, e.g. after a reload): text only, with a "Turn voice on" button.
     - Other errors: text only, with a "Turn voice on" button.
     - In all three cases the turn still completes, so the interview never waits on the voice.
   - Voice choice: the candidate's pick, else the first persona `voiceHints` voice the browser has, else the
     default English voice. Only English voices are listed. The choice and the on/off switch are stored in
     `localStorage` and never sent to the server.
   - Word `boundary` events are passed out as `onWord`, ready for Phase 6 lip sync.
   - **Watchdog raised to 110 ms per character + 5 s** (was 70 + 3). Measured in the browser: Microsoft David
     speaks at 78–100 ms per character, so the old watchdog would have opened the candidate's turn mid-speech
     on long replies.

10. **Spoken answers (Phase 5.2, 2026-12-09).** `voice/answerListener.ts`, `voice/useSpokenAnswer.ts`, `AnswerArea.tsx`.
   - One `SpeechRecognition` session per answer: continuous, with interim results. The live caption is rebuilt
     from the session's whole `results` list on each event, plus the text kept from earlier sessions.
   - The answer ends after a silence (1.2, 1.5, 2.5 or 4 s; default 1.5 s) **once something has been said**. A long
     pause before speaking never ends the turn (FR-21: thinking time). "I'm done" ends it at once. It waits up to
     0.8 s for the last words to become final, and keeps interim words if they never do.
   - Chrome ends recognition on its own (after a while with no speech, and on long sessions). The listener
     restarts it and keeps the text heard so far. More than 5 restarts within 5 s counts as a failure.
   - "I'm done" with nothing heard sends nothing, keeps the mic open and asks again (no LLM call).
   - The mic opens only when it is the candidate's turn (LISTENING, connected) **and** the interviewer voice has
     finished (`onBusyChange`). So an early server watchdog can't open the mic while the voice still plays.
   - Answers go as `turn.final`. Typed answers still go as `answer.text`; `session.start` sends the chosen mode.
   - Fallback to typing (FR-28):
     - No recognition (Firefox): typing, with a note.
     - `not-allowed`: typing, with a note saying how to allow the mic.
     - `audio-capture`: typing, with a note that no microphone was found.
     - Network or other errors: typing.
     - "Answer by voice" tries again. Mode and silence length are kept in `localStorage`.
   - Checked in the built-in browser, where mic capture is blocked: the mic opened only after the question was
     spoken, the browser refused it, and the room switched to typing. Speaking an answer still needs a person, in
     Chrome or Edge.

11. **Room integration and response timing (Phase 5.3, 2026-12-09).** `RoomStatus.tsx`, `responseTiming.ts`.
   - A turn indicator with a coloured dot (FR-23): speaking, thinking, listening (mic open), your turn (typed or
     mic opening), paused. "Speaking" follows the local voice, which can outlast the server's SPEAKING state.
   - Captions can be hidden (FR-22), but only while replies are actually spoken. With the voice off or failed,
     the text stays, because it is the only way to follow the interview.
   - `ResponseTimer` follows each answer through the latency-budget stages (ARCHITECTURE §3.2):
     - pause detection (the configured silence, or 0 for "I'm done" and typed answers);
     - recognition (wait for the final result);
     - server (sent → `transcript.final`);
     - reply (→ first interviewer text);
     - voice (→ the first sentence starts playing).
     A collapsible "Response time" panel shows the last turn and the median, and each record also goes to
     `console.info`. Pauses and errors reset the timer. These are measurements in one browser, not a benchmark.
   - Checked in the built-in browser with the fake LLM and a typed answer: total 0.1 s, the indicator went
     speaking → your turn, and captions hid and came back. Real numbers need Gemini and a spoken run.

## Consequences
- For real interviews, the user must set `GEMINI_API_KEY` in `backend/.env`. It is listed in `backend/.env.example`.
- The fallback is a second Gemini model, not a second provider. Choosing a second free provider is still open (R-LLM).
