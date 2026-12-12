# ADR 0009: Phase 8 hardening

Date: 2026-12-12 · Status: Done

## Context
Last phase before v1. Slices: 8.1 free-quota protection, 8.2 security review, 8.3 accessibility pass, 8.4 logging and
setup guide. The survey found that the app-wide daily budget from ARCHITECTURE §9 had never been built.

## Decisions
1. **An interview starts only if today's budget covers all of it** (`LlmBudget`): one request per planned minute plus 2
   for the report, on top of today's recorded requests and the same share for every running interview.
   - It is an estimate, not a hard cap. Running interviews and reports are never stopped by our own count.
   - Budget: `LLM_DAILY_REQUESTS`, default 400. The true free limit depends on the Google account (see AI Studio).
   - Checked at start only. Creating an interview stays possible; the setup page warns.
2. **Gemini's own answer wins.** A 429 whose `quotaId` contains `PerDay` is `DAILY_QUOTA`. There is no retry on that
   model, the other model is tried, and only when every model refuses for that reason is the day marked as used up.
   - The mark is kept in memory until midnight Pacific. After a restart the next refusal sets it again.
   - Based on Google's documented error format; not yet seen live in this project.
3. **Reports wait for the reset** instead of failing after about three minutes. The attempt is not counted, and the API
   returns `waitingUntil` so the page can say when.
4. **Mid-interview** the room gets `DAILY_LIMIT` without "Try again". Ending keeps the answers, and the report follows.
5. **FR-62 is a table on the Account page for admins** (`GET /api/v1/admin/usage`, role `ADMIN`), seven days. There is no
   screen to make someone an admin: it is one SQL statement (README), so no endpoint can grant it.

## Security review (8.2)
Method: reading all auth, data-access, WebSocket, logging and configuration code against the OWASP Top 10, plus tests.
Packages: all 116 backend runtime packages checked against osv.dev and `npm audit`: no known vulnerabilities on 2026-12-12.

**Fixed**
| # | Finding | Fix |
|---|---------|-----|
| 1 | Signing out left a running interview connected | Sockets opened by that sign-in close with 4002; other devices stay connected |
| 2 | Deleting the account did not stop its live interview, so text could still go to Gemini | The session is discarded after the deletion commits |
| 3 | One user could take all 50 live places by opening unstarted interviews | At most 5 sessions per user |
| 4 | Anonymous requests could fill the session table | 60 new sessions per minute per address |
| 5 | No limit on creating interviews that never start | 30 per hour per user |
| 6 | No size limit for JSON bodies, also before sign-in | 64 KB (413); undeclared length is refused (411) |
| 7 | The rate limiter's memory cap was not a real cap | New keys share one bucket when it is full |
| 8 | The backend listened on every network interface | `SERVER_ADDRESS`, default 127.0.0.1 |
| 9 | No Content Security Policy | API: `default-src 'none'`; built pages: own origin only |
| 10 | NUL characters caused server errors, or would end an interview | Field error; dropped from answers |

**Checked, no change needed:** every interview, report and progress query is scoped to the owner (404 otherwise);
passwords (BCrypt, same answer for unknown email), session rotation, cookie flags, CSRF, WebSocket origin check; all SQL
uses parameters; no raw HTML in the frontend; logs hold ids and counts, not answers, emails or keys; no key in the
project files outside `backend/.env`. The log filter promised in ARCHITECTURE §8 never existed and is not needed: the key
is only ever an HTTP header, which nothing logs. The text there is corrected.

**Accepted for a local v1, revisit before public hosting**
- Registration says when an email is taken. Hiding it needs email verification.
- Login limits are per address, not per account. Behind a proxy (Vite too) all users share one address until
  forwarded headers are configured.
- No way to change or reset a password yet.
- `frame-ancestors` for the pages must come from whatever serves `dist/`; HTTPS is needed.
- An admin who loses the role keeps it until the session ends.

## Accessibility pass (8.3)
Target: WCAG 2.2 AA (PRD). Every page was checked with axe-core in the browser (contrast and target size included), by
keyboard, and at 320 px width. `axe-core` (free, development only) also runs in the component tests.

Rules the code now follows:
- `PageHeading` is the h1 of every page: it names the browser tab and takes the focus when the page changes.
- `ConfirmButton` is the only two-step delete/end control: the focus follows the buttons and starts on the safe one.
- A control that disappears or switches off hands its focus on (start, send, "Type instead"). The answer box is read-only
  between turns, not disabled, because disabling drops the focus.
- In the room, a hidden region reads **whole** interviewer replies to screen readers, and only when the interviewer voice is
  off or broken. The visible list is not a live region: it changes every few letters, and the reader would talk over the
  voice. The candidate's own live caption is not read back either.
- Animations stop under the system's reduced-motion setting; the avatar has its own switch that starts from it.
- Phones get a notice, not a block. It depends on a touch screen and not on width alone, because 400% zoom on a computer
  looks just as narrow and must keep working.

Not checked: a real screen reader (NVDA, Narrator), the room while the microphone is listening, the admin usage table in
axe, and Firefox and Safari. Automated checks find only part of the problems, so this is not a conformance claim.

## Logging (8.4)
- Every line carries two ids, set in one place (`LogContext`, SLF4J's MDC) and not in each message: the web request and the
  interview. They follow the work to the session, Gemini and report threads, so one search shows a whole interview,
  including failed Gemini attempts, which had no id before (the promise in ARCHITECTURE: failures are traceable, FR-61).
- The request id is in the `X-Request-Id` response header and is shown with server errors as "Reference". The server always
  makes it; one sent by a client is ignored, because it could write anything into the log.
- Requests are logged when they change something, fail or take over 1 s. Query strings are never logged.
- The log also goes to a file (`backend/logs`, 14 days, 50 MB). Plain text, because one person reads it with a text
  search; Spring Boot can switch to JSON by configuration if a log service is ever used.
- Failures before the controllers (for example the database going down) now get the same error reply and reference. The wait for
  a database connection is 5 s instead of 30 s.

## Setup (8.4)
- `setup-local.ps1` also asks for the Gemini key, finds any installed PostgreSQL version, and can be run again. Before, a
  second run replaced the whole `backend/.env`, so a key added by hand was lost.
- The usual database mistakes end startup with a short instruction (`DatabaseFailureAnalyzer`) instead of a stack trace.
- Tested against a separate, empty PostgreSQL 18: wrong password, first run, adding a key, changing the password; then
  starting the app from the written settings and completing an interview and its report (placeholder interviewer).

## Still open
- Not tested: setup on a computer that has none of the tools installed, and on macOS or Linux (there is no script for them).
- Still unverified from earlier phases, because they need a person, a microphone or a used-up quota: spoken answers in Chrome
  and Edge, avatar smoothness and lip sync in a normal browser window, a screen reader, the real Gemini "daily quota used up"
  reply, and how steady the scores are for types other than behavioural.
- The second free LLM provider (D2) is still not chosen, so the fallback shares the same Google project.
