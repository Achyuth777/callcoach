# CallCoach – Implementation Plan

The roadmap, scope and "done when" criteria of each phase live in [ARCHITECTURE.md §12](ARCHITECTURE.md#12-implementation-complexity-and-roadmap).
The stack is the zero-cost one of [ADR 0003](decisions/0003-zero-cost-stack.md). This file only tracks progress.

Each phase ends with passing tests, a passing build and a short review before the next one starts.

## Progress

| Phase | Status | Evidence |
|---|---|---|
| 0. Spikes | Mostly done | [ADR 0002](decisions/0002-phase-0-spike-results.md): Gemini model chosen (D2). Still open: recognition latency, avatar FPS with a GLB. |
| 1. Foundations | **Done 2026-12-09** | `mvnw verify` 6/6 (3 unit, 3 DB integration), frontend 5/5 tests and build, health `UP`, page shows "Backend is up". Local DB via `backend/db/setup-local.ps1`. |
| 2. Accounts | **Done 2026-12-09** | [ADR 0004](decisions/0004-phase-2-accounts.md). Backend 24/24 (13 against PostgreSQL), frontend 16/16, lint and build clean, full flow checked in the browser. |
| 3. Interview domain | **Done 2026-12-09** | [ADR 0005](decisions/0005-phase-3-interview-domain.md). Backend 42/42 (incl. ownership → 404), frontend 23/23, lint and build clean, setup → history → delete checked in the browser. |
| 4. Text interviewer | Done 2026-12-09; real Gemini run checked 2026-12-12 (first words in 0.4 to 0.6 s) | Protocol contract, usage ledger + start, LLM adapter, prompts + question plan, state machine + session actor + registry + turn persistence, WebSocket endpoint, heartbeat + sweeper, frontend text room `/interviews/:id/live` (ADR 0006). Verified in the browser with the fake LLM |
| 5. Voice | In progress | 5.1 interviewer voice done 2026-12-09 (sentence-by-sentence speech, voice picker, text fallback, watchdog 110 ms/char + 5 s; ADR 0006 §9). 5.2 spoken answers done 2026-12-09 (captions, silence timer, "I'm done", auto-restart, mic gated on the voice, typed fallback; §10). 5.3 turn indicator, hideable captions, response-time panel done (§11). **Code complete; still to do: a spoken run in Chrome and Edge with Gemini, to check the latency budget** |
| 6. Avatar and behaviour | In progress | [ADR 0007](decisions/0007-phase-6-avatar.md): code-built avatar for now (D3), TalkingHead deferred (D5). 6.1 done 2026-12-09: `AvatarDriver`, word-based lip sync, `BehaviourController` (PRD §9 rules, randomised, persona intensity, reduced motion). 6.2 done 2026-12-09: code-built avatar drawn in R3F (`CodeAvatarDriver`, `AvatarController`, lazy `AvatarStage`, dev page `/dev/avatar`), 31–51 fps measured in a hidden pane. 6.3 done 2026-12-12: avatar in the room (phase from session + voice, lip sync from sentence/word events, nods on captions, "Show the interviewer" and "Reduce motion" settings, text fallback without WebGL). **Code complete; still to do: frame rate (≥ 30 fps) and lip sync checked by the user in a visible Chrome tab** |
| 7. Evaluation and progress | Done | [ADR 0008](decisions/0008-phase-7-evaluation.md). 7.1 done 2026-12-12: versioned rubrics, evaluator prompt, fake and Gemini evaluators, quote check, overall score in code. 7.2 done 2026-12-12: tables (V5), background worker with retries, report and retry endpoints. 7.3 done 2026-12-12: delivery estimates from browser speech timing (V6); not yet checked with a real voice. 7.4 done 2026-12-12: report page. 7.5 done 2026-12-12: progress page (trends, focus areas) and scores in the history. 7.6 done 2026-12-12: checked with real Gemini, spread 0.4 over 5 runs, reports in 10 to 20 s (`mvnw test -Dtest=EvaluatorQualityCheck`) |
| 8. Hardening | Done | [ADR 0009](decisions/0009-phase-8-hardening.md). 8.1 done 2026-12-12: app-wide daily AI budget, reports wait for the quota reset, admin usage table (FR-62). 8.2 done 2026-12-12: security review, 10 findings fixed, the accepted ones listed in the ADR. 8.3 done 2026-12-12: accessibility pass (WCAG 2.2 AA checks on every page, phone notice). 8.4 done 2026-12-12: request and interview ids in the logs, setup script and guide tested on an empty database. Open checks are listed in the ADR |

## After phase 8

| Work | Evidence |
|---|---|
| Public-page motion | [ADR 0010](decisions/0010-public-page-motion.md): Motion for React and Lenis smooth scrolling, with reduced-motion support and a button to pause continuous movement. |
| Password reset | [ADR 0011](decisions/0011-password-reset.md): single-use emailed reset link, valid for 30 minutes; a reset deletes all of the account's sessions. |
| Email verification | [ADR 0012](decisions/0012-email-verification.md): single-use verification link, valid for 24 hours; in production, unconfirmed accounts cannot create or start an interview. |
| API through the frontend origin | [ADR 0013](decisions/0013-api-through-frontend-origin.md): Vercel rewrites `/api` to the backend so the session cookie is first-party; the live WebSocket uses a one-time ticket. |
| Guest demo mode | [ADR 0014](decisions/0014-guest-demo-mode.md): one 10-minute interview without creating an account, with per-address and daily limits; guest accounts are cleaned up after 24 hours. |
| Continuous integration | [`.github/workflows/ci.yml`](../.github/workflows/ci.yml): on every push to `main` and every pull request, runs frontend lint, tests and build, and backend `mvnw verify` against PostgreSQL 18. |
