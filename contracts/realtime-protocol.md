# Real-time protocol: `WSS /api/v1/interviews/{id}/live`

Text-only WebSocket between the browser and the backend during one interview (ARCHITECTURE §3, §7.2).
Speech recognition and speech synthesis run in the browser; only text crosses this socket.
This document is the contract for Phase 4: the server's `SessionStateMachine` implements the table in §4 exactly.

## 1. Handshake

- Signed in by the session cookie of the REST API, or, when the page reaches REST through its own origin, by a
  one-time ticket: `POST /api/v1/interviews/{id}/live-ticket` returns `{"ticket"}`, sent as `?ticket=`. It works once, for
  that interview, within 30 seconds, and ends with the sign-in.
- `Origin` must be an allowed origin (dev: `http://localhost:5173`).
- The user owns the interview (otherwise the upgrade is refused with 404, like REST).
- The interview is `CREATED` (new session) or `IN_PROGRESS` with a live server-side session (resume).
  Anything else: refused with 409.
- Refusals are plain HTTP answers to the upgrade request: 401 not signed in, 403 origin not allowed,
  404 not your interview, 409 not startable or resumable, 503 server busy.
- A second connection for the same interview takes over: the old socket is closed with code 4001 (`replaced`).
- Signing out closes the sockets opened by that sign-in with 4002 (`signed out`). Deleting the account ends the session.
- The server holds at most `callcoach.realtime.max-sessions` live sessions; past that a new session is refused
  with 503 (`SERVER_BUSY`). Resuming an existing session is always allowed. If the server fills up between the
  handshake and the connection, the socket is closed with 1013 (try again later).

## 2. Messages

Every message is one JSON object with a `type` field. Text fields are UTF-8. Maximum frame: 16 KB.

### Client → server

| Type | Fields | Accepted in | Notes |
|---|---|---|---|
| `session.start` | `voiceMode: "speech" \| "typed"` | `READY` | Counts one interview against the daily limit. |
| `turn.final` | `text` (1–4,000 chars after trim), optional `timing` | `LISTENING` | Candidate's answer (recognised speech). `timing`: see below. |
| `answer.text` | `text` (1–4,000 chars after trim) | `LISTENING` | Typed answer (FR-28). Same handling as `turn.final`. |
| `playback.finished` | `turnId` | any | Counts only in `INTERVIEWER_SPEAKING`, for the current interviewer turn. Otherwise ignored: the voice can finish late. |
| `question.repeat` | — | `LISTENING` | Re-sends the last interviewer turn (FR-29); no LLM call. |
| `reply.retry` | — | `LISTENING`, only after `LLM_UNAVAILABLE` | Asks for the failed reply again; the answer is not saved twice. |
| `session.pause` | — | `LISTENING`, `INTERVIEWER_SPEAKING` | FR-26. |
| `session.resume` | — | `PAUSED` | |
| `session.end` | — | any except `ENDED` | Candidate ends the interview. |
| `ping` | — | any | Keep-alive, every 15 s. The client reconnects if nothing arrives within 10 s of it. |

`timing` is `{startDelayMs, speechMs, longPauses}`, for the delivery estimates in the report. `startDelayMs`: mic open
to first recognised words. `speechMs`: first to last recognised words. `longPauses`: pauses of 2 s or more within the
answer, or `null` if the silence setting ends answers sooner. Missing or invalid timing is ignored, not an error.

### Server → client

| Type | Fields | When |
|---|---|---|
| `state` | `value`: `READY \| THINKING \| INTERVIEWER_SPEAKING \| LISTENING \| PAUSED \| ENDED` | On every state change. |
| `transcript.final` | `turnId, text` | Candidate turn as saved. Until it arrives, the client keeps the answer, and sends it again if a `LISTENING` snapshot after a reconnect does not have it. |
| `interviewer.text` | `turnId, delta` | Streamed reply text (control line already removed). |
| `interviewer.text_end` | `turnId, control` | Reply complete. `control`: `follow_up \| next_question \| wrap_up \| end`. |
| `session.snapshot` | `state, turns[{turnId, speaker, text, streaming?}], elapsedSeconds, remainingSeconds` | After every attach (new or resumed). `streaming: true` marks a reply still being written: its text so far, which the next `interviewer.text` continues. |
| `timer` | `elapsedSeconds, remainingSeconds` | Every 15 s while not `PAUSED`. |
| `error` | `code, retryable, message` | See §5. Does not change state by itself. |
| `session.ended` | `reason`: `CANDIDATE \| INTERVIEWER \| TIME_LIMIT \| ABANDONED \| FAILED` | Last message; the server then closes the socket (1000). |
| `pong` | — | Reply to `ping`. |

`turnId` is the turn's `seq` in `interview_turns`, as a string.

## 3. States

| State | Meaning | Microphone (browser) |
|---|---|---|
| `READY` | Attached, interview not started yet. | Off |
| `THINKING` | Candidate turn saved; the LLM reply is being generated. | Off |
| `INTERVIEWER_SPEAKING` | Reply streamed; browser speaks it sentence by sentence. | Off (no echo) |
| `LISTENING` | Waiting for the candidate's answer. | On |
| `PAUSED` | Candidate paused. Timers stopped. | Off |
| `ENDED` | Over. Terminal. | Off |

## 4. State × event table

`—` means the event is rejected with `error PROTOCOL` (retryable: false) and nothing changes.
"Reply" means: start an LLM call with the history, the question plan, the question index and the remaining time;
stream deltas as `interviewer.text`; on completion save the interviewer turn and send `interviewer.text_end`.

| Event \ State | READY | THINKING | INTERVIEWER_SPEAKING | LISTENING | PAUSED |
|---|---|---|---|---|---|
| `session.start` | check quota and LLM → mark `IN_PROGRESS`, record start, build plan → **THINKING**, reply (greeting + first question). Quota used → `error DAILY_LIMIT`; LLM not configured → `error LLM_UNAVAILABLE`; another interview live → `error ANOTHER_INTERVIEW_LIVE`; stay. | — | — | — | — |
| `turn.final` / `answer.text` | — | — | — | save candidate turn, send `transcript.final` → **THINKING**, reply | — |
| LLM reply completed (`control`) | | `wrap_up`/`follow_up`/`next_question`: → **INTERVIEWER_SPEAKING**, start watchdog. `end`: → **INTERVIEWER_SPEAKING**, end after playback. An empty reply (control line only) counts as failed, unless it is `end`. | | | |
| LLM failed (after retry and fallback) | | text already streamed is saved and closed with `interviewer.text_end` (`follow_up`); send `error LLM_UNAVAILABLE` (retryable) → **LISTENING**; the client offers "Try again" (`reply.retry`). If the daily AI quota is used up: `error DAILY_LIMIT` instead. | | | |
| `reply.retry` | — | — | — | after a failed reply: → **THINKING**, reply again (no new candidate turn). Otherwise `PROTOCOL`. | — |
| `playback.finished` (current turn) or watchdog | ignored | ignored | ended-by-interviewer flag → **ENDED** (`INTERVIEWER`); otherwise → **LISTENING** | ignored | ignored |
| `question.repeat` | — | — | — | re-send last interviewer turn → **INTERVIEWER_SPEAKING** | — |
| `session.pause` | — | — | → **PAUSED** (turn counts as delivered) | → **PAUSED** | — |
| `session.resume` | — | — | — | — | → **LISTENING** (→ **ENDED** `INTERVIEWER` if the paused turn was the goodbye) |
| `session.end` | → **ENDED** (`CANDIDATE`), interview stays `CREATED` (nothing counted) | cancel LLM, save the partial reply → **ENDED** (`CANDIDATE`) | → **ENDED** (`CANDIDATE`) | → **ENDED** (`CANDIDATE`) | → **ENDED** (`CANDIDATE`) |
| Soft wrap-up (T − 2 min) | | flag only: the next LLM call is told to wrap up | flag | flag | flag |
| Hard stop (T + 2 min) | | cancel LLM, save partial → **ENDED** (`TIME_LIMIT`) | → **ENDED** (`TIME_LIMIT`) | → **ENDED** (`TIME_LIMIT`) | → **ENDED** (`TIME_LIMIT`) |
| Paused for 10 min | | | | | → **ENDED** (`ABANDONED`) |
| Socket closed / idle 60 s | detach; session ends after 2 min | detach (reply still completes and is saved) | detach | detach | detach |
| Resume window (2 min) expired | discard | → **ENDED** (`ABANDONED`) | → **ENDED** (`ABANDONED`) | → **ENDED** (`ABANDONED`) | → **ENDED** (`ABANDONED`) |
| Attach (new socket) | send `session.snapshot` | send `session.snapshot` with the reply so far; streaming continues | snapshot; the client speaks the current turn again | snapshot | snapshot |

`ENDED` accepts nothing; the socket is closed after `session.ended`. Internal events that no longer apply (a late
watchdog, a reply from a cancelled call) are ignored without an error.

Question index: the greeting's turn is question 0; after that, a reply with `next_question` moves to the next
planned topic, and the interviewer turn records the index it asks about.
Ending in any state except `READY` marks the interview `COMPLETED` (`CANDIDATE`, `INTERVIEWER`, `TIME_LIMIT`)
or `ABANDONED`, sets `ended_at`, and queues the evaluation.

Watchdog: if `playback.finished` does not arrive within `110 ms × characters + 5 s` of `interviewer.text_end`,
the server behaves as if it had.

## 5. Errors

| Code | Retryable | Meaning |
|---|---|---|
| `PROTOCOL` | no | Message not allowed in this state, unknown type, bad JSON, or text too long/empty. |
| `DAILY_LIMIT` | no | No interviews left today, or the shared AI quota has no room (`session.start`); or the AI quota ran out during the interview (no reply can follow today). |
| `LLM_UNAVAILABLE` | yes | The interviewer could not answer after a retry and the fallback model. |
| `RATE_LIMITED` | yes | Over ~5 messages/s (burst 20). The message was dropped. |
| `ANOTHER_INTERVIEW_LIVE` | no | Another of the user's interviews is in progress (`session.start`). |
| `INTERNAL` | yes | Unexpected server error. If it happens mid-interview the session ends with `FAILED`. |

## 6. Limits

Frames ≤ 16 KB; answers ≤ 4,000 characters; ~5 messages/s, burst 20; idle disconnect 60 s without any
message (ping counts); `PAUSED` capped at 10 min; hard stop at planned duration + 2 min.
