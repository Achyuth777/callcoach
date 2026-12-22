# CallCoach

**Practise job interviews out loud with a 3D AI interviewer that asks follow-up questions, then shows you, in your own words, what to improve.**

A candidate picks a track, a role, and an interviewer, then sits a spoken interview. The browser turns speech into text. The backend owns the question plan, the clock, and the transcript, and streams each reply from Gemini. After the interview, a report scores the answers and quotes them.

Live at [call-coach-v1.vercel.app](https://call-coach-v1.vercel.app/). The frontend on `main` is what that site serves. The API runs on Render.

[![CI](https://github.com/Achyuth777/callcoach/actions/workflows/ci.yml/badge.svg)](https://github.com/Achyuth777/callcoach/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-000000?logo=vercel&logoColor=white)](https://call-coach-v1.vercel.app/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)](frontend/package.json)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](frontend/package.json)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.2-6DB33F?logo=springboot&logoColor=white)](backend/pom.xml)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=white)](backend/src/main/resources/db/migration)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**[Live app](https://call-coach-v1.vercel.app/)** · **[REST contract](contracts/openapi.json)** · **[Live protocol](contracts/realtime-protocol.md)** · **[Architecture](docs/ARCHITECTURE.md)**

---

## Screenshots

Captured from the studio layout on `main`. The landing, sign-in, interview room, report, history, and progress shots are from the live site. The setup shot is the same frontend, signed in locally, so the form shows a full account rather than a used demo. Sample answers were written for the capture and typed. No API keys or personal accounts appear.

<p align="center">
  <img src="docs/screenshots/landing-desktop.webp" alt="CallCoach landing page with the headline, start buttons, and an example interview room" width="920" />
</p>

<p align="center"><em>Landing: start a mock interview, try a guest demo, or read how a session works.</em></p>

<p align="center">
  <img src="docs/screenshots/interview-ready-desktop.webp" alt="Dark studio interview room with Priya, the 3D interviewer, waiting to start a behavioural interview" width="920" />
</p>

<p align="center"><em>Interview room: Priya on the studio stage, with speaking or typing, and a pill control dock.</em></p>

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/landing-mobile.webp" alt="CallCoach landing page on a phone, with the computer-only notice and start buttons" width="260" />
      <br /><sub>Landing on a phone. Interviews themselves need a computer</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/report-mobile.webp" alt="Behavioural interview report on a phone showing an overall score of 3.2 out of 5" width="260" />
      <br /><sub>The report opens on a phone after the interview</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/progress-mobile.webp" alt="Progress page on a phone listing focus areas from a behavioural interview" width="260" />
      <br /><sub>Focus areas from the latest scored interview of that type</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/history-mobile.webp" alt="Interview history on a phone showing one completed behavioural interview scored 3.2" width="260" />
      <br /><sub>History: type filter, score, and status</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/login-desktop.webp" alt="Sign-in page with email, password, guest continue, and an example interview question" width="260" />
      <br /><sub>Sign in, or continue as a guest</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/consent-desktop.webp" alt="Consent screen listing what happens to speech, answers, and stored transcripts" width="260" />
      <br /><sub>Consent before the first interview</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/setup-desktop.webp" alt="New interview form with type, role, seniority, difficulty, duration, and interviewer" width="920" />
</p>

<p align="center"><em>Setup: four tracks, 10 to 45 minutes, and Alex or Priya. A guest demo is fixed at 10 minutes.</em></p>

<p align="center">
  <img src="docs/screenshots/interview-live-desktop.webp" alt="Live interview with Priya thinking after a typed answer, transcript on the right" width="920" />
</p>

<p align="center"><em>A live turn: the answer is in the transcript, and Priya is preparing the follow-up.</em></p>

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/report-desktop.webp" alt="Behavioural interview report with overall score 3.2, summary, strengths, and improvements" width="440" />
      <br /><sub>Report: overall score, summary, what went well, what to improve</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/report-scores-desktop.webp" alt="Report scores with 1 to 5 meters and quotes linked to the transcript" width="440" />
      <br /><sub>Each criterion has a score, feedback, and quotes from the transcript</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/history-desktop.webp" alt="Interview history listing one completed behavioural interview scored 3.2 out of 5" width="440" />
      <br /><sub>History after the report is ready</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/progress-desktop.webp" alt="Progress page for behavioural interviews with focus areas and an overall score of 3.2" width="440" />
      <br /><sub>Progress: focus areas now, a trend after a second interview of that type</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/landing-scoring-desktop.webp" alt="Landing page scoring section with example STAR scores and quotes linked to a transcript" width="920" />
</p>

<p align="center"><em>The landing page shows the same evidence pattern the report uses: a score, then the words behind it.</em></p>

---

## Why CallCoach

Interview practice often stops at a list of questions. Reading an answer is the easy part. Saying it to someone who asks "why?" is the part that fails in the room. A friend is inconsistent. A human coach is expensive and hard to book. A text chat never trains speaking under a clock.

CallCoach puts a candidate in a studio with Alex or Priya. The interviewer follows a plan for the chosen track, then follows up on what was actually said. After the session, the report quotes the transcript. A quote that is not in the transcript is dropped.

It is for graduates, engineers changing jobs, career switchers, and people who want spoken practice in English before a real interview.

There is an account login. A visitor can also try one 10-minute guest interview. Guest data is deleted after a day.

---

## Key Features

### Interview

- Four tracks: technical, HR, behavioural, and system design. Setup also takes target role, seniority, difficulty, length (10, 20, 30, or 45 minutes), and the interviewer.
- Alex is friendly. Priya is demanding. Both are GLB models with ARKit and viseme lip sync, blinking, and posture tied to the turn.
- Speak in Chrome or Edge, with live captions, or type in any desktop browser. Pause, repeat the question, or end early.
- The backend streams the reply sentence by sentence, so the interviewer can start talking before the full reply is done. The default model is `gemini-3.5-flash-lite`.

### Report and progress

- After the interview, a background job scores the transcript against a versioned rubric. Each criterion gets 1 to 5, feedback, and quotes linked to the transcript.
- Delivery estimates (pace, filler words, long pauses) are shown and do not change the score.
- History lists past interviews. Progress shows focus areas and score trends per track.
- Answers shorter than 150 words are not scored. The page says there is not enough to evaluate.

### Accounts and limits

- Register, sign in, consent, email verification (on in the hosted `prod` profile), and password reset by a one-time link that expires after 30 minutes.
- A signed-in account can start 3 interviews a day. A guest can start 1. The shared Gemini budget is `LLM_DAILY_REQUESTS` (default 400).
- Guest demos: 3 an hour per address, and `GUEST_MAX_PER_DAY` (default 30) in any 24 hours.
- Delete one interview, or the whole account. Guest accounts cannot delete themselves; the daily cap would otherwise be reusable.

### Reliability and accessibility

- Each live interview is an actor with one mailbox and an explicit state machine. A dropped socket can resume within 2 minutes.
- Report JSON must match a schema. Quotes are checked against the transcript.
- Phone-first notices, keyboard operation, captions, and a reduced-motion setting. Automated accessibility checks run with axe-core.
- Logs keep ids, counts, and timings. Answers, names, emails, passwords, and keys stay out.

---

## How a Live Interview Works

The browser never sends audio to CallCoach. Speech recognition and speech synthesis run in the browser. Only text crosses the WebSocket.

1. Setup creates the interview. The room opens `WSS /api/v1/interviews/{id}/live`. On the hosted site, REST goes through the Vercel origin so the session cookie stays first-party; the socket goes to the backend with a one-time ticket.
2. `session.start` counts the interview against the daily limit. The interviewer greets the candidate and asks the first question.
3. The candidate answers by voice or by typing. The backend saves the turn, asks Gemini for the next reply, and streams `interviewer.text` deltas.
4. The browser speaks the reply. Word timings drive the mouth shapes. If a voice reports no timings, the frontend estimates them.
5. When the interview ends, an evaluation worker scores the transcript and writes the report.

```mermaid
flowchart LR
  browser["Browser<br/>React 19 + Three.js"]
  vercel["Vercel<br/>static frontend"]
  api["Spring Boot<br/>REST + WebSocket"]
  db[("PostgreSQL 18")]
  gemini["Gemini API<br/>free tier"]

  browser -->|"pages"| vercel
  browser -->|"REST /api/v1<br/>session cookie + CSRF"| api
  browser -->|"text only<br/>WSS live socket"| api
  api --> db
  api --> gemini
```

```mermaid
sequenceDiagram
  participant Candidate
  participant Browser
  participant Backend
  participant Gemini
  Candidate->>Browser: Speak or type an answer
  Browser->>Backend: turn.final or answer.text
  Backend->>Gemini: Next interviewer reply
  Gemini-->>Backend: Streamed sentences
  Backend-->>Browser: interviewer.text deltas
  Browser->>Candidate: Spoken reply and lip sync
  Candidate->>Browser: End interview
  Backend->>Gemini: Score the transcript
  Gemini-->>Backend: Report JSON
  Backend-->>Browser: Scores and checked quotes
```

A dropped connection can reattach within 2 minutes. The server sends a snapshot, so the browser does not replay local state. The protocol is in [contracts/realtime-protocol.md](contracts/realtime-protocol.md).

---

## Architecture

| Part | Role |
| --- | --- |
| Vercel | Builds `frontend/` and serves [call-coach-v1.vercel.app](https://call-coach-v1.vercel.app/). `frontend/vercel.json` rewrites `/api` to the Render backend. |
| Render | Docker image from `backend/Dockerfile`. Health is `/actuator/health`. The free instance can take a minute to wake. |
| Spring Boot 4 | REST under `/api/v1`, the live session actor, evaluation worker, auth, and mail. |
| PostgreSQL 18 | Users, sessions, interviews, transcripts, evaluations, usage. The schema uses `uuidv7()`. |
| Gemini free tier | Interviewer and evaluator. The key stays on the backend. |
| Web Speech API | Recognition and the interviewer voice. Chrome and Edge can send recognition audio to the browser maker. |
| Brevo | Password-reset and verification mail over HTTPS. Free hosts often block SMTP ports. |

**Hosted layout.** Frontend on Vercel, backend on Render in Singapore, PostgreSQL 18. REST is same-origin through Vercel. The live socket uses `VITE_API_BASE_URL` and a ticket from `POST /api/v1/interviews/{id}/live-ticket`.

**Local layout.** Vite on http://localhost:5173 proxies `/api` and the socket to the backend on port 8080. The browser never needs the backend URL.

---

## Tech Stack

| Part | Technology |
| --- | --- |
| Frontend | React 19, TypeScript 7, Vite 8, Tailwind CSS 4, React Router 8, Motion, Lenis |
| 3D interviewer | Three.js, React Three Fiber, GLB models with ARKit and viseme morph targets |
| Backend | Java 17, Spring Boot 4.2 (Security, Data JPA, WebSocket, Session), Flyway |
| Database | PostgreSQL 18 |
| AI | Gemini API: `gemini-3.5-flash-lite`, falling back to `gemini-flash-lite-latest` |
| Voice | Web Speech API |
| Mail | Brevo HTTPS API, or `MAIL_PROVIDER=log` locally |
| Tests | JUnit 5, Vitest, Testing Library, axe-core, oxlint |
| CI | GitHub Actions: Node 24 frontend job, Java 17 + PostgreSQL 18 backend job |

---

## Project Structure

```text
callcoach/
  README.md
  LICENSE                         MIT for the code; avatar models are separate
  .github/workflows/ci.yml        Frontend lint/test/build; backend verify
  backend/
    Dockerfile                    Hosted backend image
    mvnw, mvnw.cmd                Maven wrapper (run with sh on Unix if needed)
    db/setup-local.ps1            Windows database and .env setup
    db/setup-local.sql            Creates role and database callcoach
    .env.example                  Backend settings template
    src/main/java/com/callcoach/  Auth, interviews, live sessions, evaluation
    src/main/resources/
      application.yml             Defaults, including Gemini models
      db/migration/               Flyway V1–V9
      personas/                   alex.yaml, priya.yaml
      prompts/                    Versioned interviewer prompts
      rubrics/                    Versioned scoring rubrics
    src/test/java/                Unit tests (*Test) and integration tests (*IT)
  frontend/
    package.json                  lint, test, build, api:types
    vercel.json                   Proxy /api to the Render backend
    public/avatars/               alex.glb, priya.glb, and their terms
    src/features/                 Landing, auth, setup, live room, report, progress
  contracts/
    openapi.json                  REST contract
    realtime-protocol.md          Live WebSocket contract
  docs/
    PRD.md, ARCHITECTURE.md, PLAN.md
    decisions/                    Why the code differs from the first design
    screenshots/                  README screenshots of the studio UI
  spikes/                         Early experiments, not part of the app
```

REST routes, all under `/api/v1`:

`GET /auth/csrf`, `POST /auth/register`, `POST /auth/login`, `POST /auth/guest`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/password/forgot`, `POST /auth/password/reset`, `POST /auth/email/verify`, `POST /me/verification-email`, `POST /me/consent`, `DELETE /me`, `GET /interview-options`, `POST /interviews`, `GET /interviews`, `GET /interviews/{id}`, `GET /interviews/{id}/transcript`, `DELETE /interviews/{id}`, `GET /me/usage`, `POST /interviews/{id}/live-ticket`, `GET /interviews/{id}/evaluation`, `POST /interviews/{id}/evaluation/retry`, `GET /progress`, `GET /admin/usage`.

The live socket is `WSS /api/v1/interviews/{id}/live`.

---

## Local Development

You need JDK 17 or newer, Node.js 24 or newer, and PostgreSQL 18. The schema uses `uuidv7()`. Maven is not required: the backend ships the wrapper.

Get a free Gemini API key at [Google AI Studio](https://aistudio.google.com/apikey). The interviewer and the reports need it. To work on pages without a key, set `LLM_PROVIDER=fake` in `backend/.env`.

```bash
git clone https://github.com/Achyuth777/callcoach.git
cd callcoach
```

### Windows

1. Install [Git](https://git-scm.com/), [JDK 17+](https://adoptium.net/), [Node.js 24+](https://nodejs.org/), and [PostgreSQL 18](https://www.postgresql.org/download/windows/). Remember the `postgres` password.
2. From `backend/`, create the database and write `backend/.env`:

   ```powershell
   cd backend
   powershell -ExecutionPolicy Bypass -File db\setup-local.ps1
   ```

   The script asks for the `postgres` password, a new password for the `callcoach` user, and the Gemini key. If PostgreSQL is not on 5432, add `-Port 5433`.
3. Install frontend packages, then start both processes:

   ```powershell
   cd ..\frontend
   npm ci
   ```

   ```powershell
   cd backend
   .\mvnw.cmd spring-boot:run
   ```

   ```powershell
   cd frontend
   npm run dev
   ```

### macOS and Linux

1. Install Git, JDK 17+, Node.js 24+, and PostgreSQL 18. On macOS, Homebrew packages such as `postgresql@18` work if `psql` is on `PATH` and the server is running. On Linux, use PostgreSQL 18 packages and start the server.
2. Create the database user and database. Replace `YOUR_DB_PASSWORD` with a password of your choice. From `backend/`:

   ```bash
   cd backend
   sudo -u postgres psql -v app_password=YOUR_DB_PASSWORD -f db/setup-local.sql
   ```

   On macOS, if your install uses your own superuser instead of `postgres`:

   ```bash
   psql -d postgres -v app_password=YOUR_DB_PASSWORD -f db/setup-local.sql
   ```

3. Write `backend/.env` from the template, then set the password and key:

   ```bash
   cp .env.example .env
   ```

   Set `DB_PASSWORD` to the same value you passed to `psql`, and set `GEMINI_API_KEY`. For local mail links without Brevo, set `MAIL_PROVIDER=log`. The reset or verification link is then printed in the backend log.
4. Install frontend packages and start both processes:

   ```bash
   cd ../frontend
   npm ci
   ```

   ```bash
   cd backend
   sh ./mvnw spring-boot:run
   ```

   ```bash
   cd frontend
   npm run dev
   ```

   `sh ./mvnw` is used because the wrapper is committed from Windows without its executable bit. The same form is what CI runs.

Open http://localhost:5173 in Chrome or Edge for spoken answers. Other desktop browsers can type. Create an account, accept consent, and allow the microphone when the room asks.

`backend/.env` is gitignored. Never put the Gemini key in the frontend.

---

## Environment Variables

The backend reads `backend/.env` or the real environment. The environment wins. [backend/.env.example](backend/.env.example) is the template.

| Variable | Default | Required | Purpose |
| --- | --- | --- | --- |
| `DB_URL` | `jdbc:postgresql://localhost:5432/callcoach` | No | Database address |
| `DB_USERNAME` | `callcoach` | No | Database user |
| `DB_PASSWORD` | none | **Yes** | Database password. The backend does not start without it |
| `DATABASE_URL_UNPOOLED`, `DATABASE_URL` | none | No | Neon connection string, used when `DB_URL` is unset |
| `SERVER_ADDRESS` | `127.0.0.1` | No | Bind address locally |
| `SERVER_PORT` | `8080` | No | Backend port |
| `PORT` | none | No | Set by container hosts; wins over `SERVER_PORT` |
| `SPRING_PROFILES_ACTIVE` | none | When hosted | `prod` listens on `0.0.0.0` and logs to stdout |
| `FORWARD_HEADERS_STRATEGY` | `none` (`framework` in prod) | No | How proxy forwarded headers are read |
| `CORS_ALLOWED_ORIGINS` | empty | When hosted apart | Frontend origins allowed to call the API |
| `COOKIE_SAME_SITE` | `lax` | No | `none` when frontend and backend are on different sites |
| `COOKIE_SECURE` | `true` | No | Marks the session cookie `Secure` |
| `DB_POOL_SIZE` | `5` | No | Database connections in the prod profile |
| `GEMINI_API_KEY` | empty | For real interviews | Gemini key from Google AI Studio |
| `LLM_PROVIDER` | `gemini` | No | `fake` gives placeholder replies with no network |
| `GEMINI_PRIMARY_MODEL` | `gemini-3.5-flash-lite` | No | Model tried first |
| `GEMINI_FALLBACK_MODEL` | `gemini-flash-lite-latest` | No | Tried when the first fails; empty means none |
| `LLM_DAILY_REQUESTS` | `400` | No | Gemini requests per day for the whole app |
| `BREVO_API_KEY` | empty | For mail | Brevo API key |
| `MAIL_FROM` | empty | For mail | Sender address verified with Brevo |
| `MAIL_PROVIDER` | `brevo` | No | `log` prints the email; refused in the prod profile |
| `REQUIRE_EMAIL_VERIFICATION` | `false`, `true` in prod | No | Unconfirmed accounts cannot start interviews |
| `GUEST_MAX_PER_DAY` | `30` | No | Demo accounts in any 24 hours, for everyone together |
| `APP_BASE_URL` | `http://localhost:5173` | When hosted | Frontend address used in emailed links |
| `ALLOWED_ORIGINS` | `http://localhost:5173` | No | Origins allowed to open the interview socket |
| `LOG_FILE` | `logs/callcoach.log` | No | Log file, relative to `backend/` |
| `API_DOCS_ENABLED` | `false` | No | Serves the OpenAPI description |

Frontend build variables:

| Variable | Purpose |
| --- | --- |
| `VITE_API_VIA_PROXY` | `true` on Vercel: REST stays on the frontend origin |
| `VITE_API_BASE_URL` | Backend origin for the live socket when the page is hosted apart |
| `VITE_LANDING_ONLY` | `true` builds the landing page without sign-in |

---

## Testing & CI

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs on every push to `main` and on every pull request.

| Job | What it runs |
| --- | --- |
| `frontend` | Node 24: `npm ci`, `npm run lint`, `npm test`, `npm run build` in `frontend/` |
| `backend` | Java 17 and a PostgreSQL 18 service: `sh ./mvnw -B --no-transfer-progress verify` in `backend/` |

Local commands:

| Command | Run in | What it does | Needs database |
| --- | --- | --- | --- |
| `sh ./mvnw test` or `.\mvnw.cmd test` | `backend/` | Backend unit tests (`*Test`) | No |
| `sh ./mvnw verify` or `.\mvnw.cmd verify` | `backend/` | Unit and integration tests (`*IT`) | Yes |
| `npm test` | `frontend/` | Frontend tests (Vitest) | No |
| `npm run lint` | `frontend/` | Lint (oxlint) | No |
| `npm run build` | `frontend/` | Type check and production build | No |
| `VITE_LANDING_ONLY=true npm run build` | `frontend/` | Landing-only build | No |
| `npm run api:types` | `frontend/` | Regenerates API types from `contracts/openapi.json` | No |
| `sh ./mvnw test -Dtest=EvaluatorQualityCheck` | `backend/` | Scores sample interviews with real Gemini; uses the free quota | No |

Integration tests use the local `callcoach` database and a separate schema, `callcoach_it`. They need `DB_PASSWORD` (and the other `DB_*` settings if they differ from the defaults).

---

## Deployment

A human deploys. This repo does not deploy by itself.

### Database

PostgreSQL 18 with TLS. Example: `DB_URL=jdbc:postgresql://<host>/<database>?sslmode=require`. Neon can also supply `DATABASE_URL_UNPOOLED` or `DATABASE_URL`.

### Backend on Render

1. Build [backend/Dockerfile](backend/Dockerfile).
2. Health check path: `/actuator/health`.
3. Set `SPRING_PROFILES_ACTIVE=prod`, `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `GEMINI_API_KEY`, `ALLOWED_ORIGINS`, `CORS_ALLOWED_ORIGINS`, `APP_BASE_URL`, and the Brevo settings if mail should send.
4. The prod profile listens on `0.0.0.0` and `$PORT`.

The current live API is `https://callcoach-backend.onrender.com`.

### Frontend on Vercel

1. Import the repository with root directory `frontend`.
2. Build settings match [frontend/vercel.json](frontend/vercel.json): `VITE_API_VIA_PROXY=true npm run build`, output `dist`.
3. Set `VITE_API_BASE_URL` to the backend origin, with no trailing slash. The live socket uses that value.
4. `/api` is rewritten to the backend so the session cookie stays first-party. If you host your own copy, change the backend address in `vercel.json`.

Vite bakes `VITE_*` values into the build. Changing them needs a redeploy.

A landing-only build (`VITE_LANDING_ONLY=true`) has no sign-in. The live site is the full app.

---

## Security and Privacy

- Sessions stay on the server, behind an HttpOnly, SameSite cookie. State-changing requests need a CSRF token.
- Rate limits: sign-in 10 a minute, registration 5 an hour, password reset 5 requests an hour, guest sessions 3 an hour per address, plus the daily AI budget.
- Another user's interview is answered as not found.
- Built pages load only the site's own files, plus `blob:` for textures inside the 3D models.
- Consent is required before the first interview.
- CallCoach does not store or receive audio. Only text reaches Gemini. On the Gemini free tier, Google may use that text to improve its products. Leave out personal details.
- Password-reset tokens are stored as hashes. The response is the same whether or not the account exists. A reset signs the account out everywhere.
- You can delete one interview, or the whole account.

---

## Troubleshooting

| What you see | What to check |
| --- | --- |
| Backend will not start: database password | `DB_PASSWORD` is set in `backend/.env` or the environment |
| PostgreSQL cannot be reached | The PostgreSQL 18 service is running, and the port matches `DB_URL` |
| "CallCoach could not start. Cannot reach the server" | Start the backend, or wait until it has started. On the live site, the Render instance may be waking |
| Interviewer unavailable every time | `GEMINI_API_KEY` is missing or wrong, or `LLM_PROVIDER` is not `gemini` |
| Portrait instead of the 3D interviewer | The model did not load. Check `frontend/public/avatars/` |
| Voice answers unavailable | Use Chrome or Edge on a computer, and allow the microphone |
| Guest demo refused | The hourly or daily guest cap is used up. Create an account, or try later |
| Hosted sign-in fails on iPhone or Safari | REST must go through the frontend origin (`VITE_API_VIA_PROXY=true` and the `/api` rewrite) |
| An error with "Reference: …" | Look that id up in `backend/logs/callcoach.log` |

---

## Documentation

| Document | What it covers |
| --- | --- |
| [Product requirements](docs/PRD.md) | Who it is for, and what it must do |
| [Architecture](docs/ARCHITECTURE.md) | The original design. Decision records say where the code differs |
| [Decision records](docs/decisions/) | Each important choice and its reasons |
| [Plan](docs/PLAN.md) | What was built in each phase |
| [REST contract](contracts/openapi.json) | Request and response shapes |
| [Live protocol](contracts/realtime-protocol.md) | WebSocket messages and the state table |

---

## Status and Limits

- The live site is the full app: landing, accounts, guest demo, interviews, reports, and progress.
- Voice answers need Chrome or Edge. Interviews are in English. Phones can read a report; they are not the interview device.
- Priya is close to photorealistic. Alex is a stylised character. The models are about 14 MB and 3 MB, so the first room can take a moment to show them.
- Scores come from an AI and are for practice. They can be wrong, and they do not predict a hiring decision.
- Pace and filler words are estimates and do not count towards the score.

---

## Author

**Achyuth PV** ([Achyuth777](https://github.com/Achyuth777))

---

## License

The code is [MIT](LICENSE). The two 3D avatar models are **not**: they are third-party files for non-commercial use only. See [their sources and terms](frontend/public/avatars/LICENSE.md).
