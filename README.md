# CallCoach

[![CI](https://github.com/Achyuth777/callcoach/actions/workflows/ci.yml/badge.svg)](https://github.com/Achyuth777/callcoach/actions/workflows/ci.yml)

**Practise job interviews out loud with a 3D AI interviewer that asks follow-up questions, then shows you, in your own words,
what to improve.**

**Live landing page:** [call-coach-v1.vercel.app](https://call-coach-v1.vercel.app/). To run the full app, see
[Getting started](#getting-started-windows) or [Running modes](#running-modes).

![Priya, a CallCoach interviewer: a realistic 3D woman in a dark blazer, facing the camera against a dark studio backdrop](docs/images/interview-room.png)

## Contents

- [Highlights](#highlights)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Running modes](#running-modes)
- [Getting started (Windows)](#getting-started-windows)
- [Environment variables](#environment-variables)
- [API and protocols](#api-and-protocols)
- [Testing and quality](#testing-and-quality)
- [Security and privacy](#security-and-privacy)
- [Troubleshooting](#troubleshooting)
- [AI quota and logs](#ai-quota-and-logs)
- [Documentation](#documentation)
- [Status and limits](#status-and-limits)
- [License](#license)

## Highlights

- **Four interview types:** technical, HR, behavioural and system design, for your target role, level and length
  (10 to 45 minutes).
- **A real conversation.** The interviewer works from a question plan but reacts to what you say: it follows up, moves on and
  wraps up in time. Choose a friendly or a demanding interviewer.
- **A 3D interviewer** with lip sync, blinking, nods and posture that follow the conversation, and a reduced-motion setting.
- **Voice or typing.** Speak in Chrome or Edge with live captions, or type in any desktop browser.
- **A report with evidence.** Every score has feedback and quotes from your own answers, linked to the transcript.
- **Email verification:** new accounts confirm their address before interviews (on in hosted deployments).
- **Forgot password:** a reset link by email that works once and expires after 30 minutes.
- **Progress over time:** score trends per interview type, and what to work on next.
- **Zero cost:** the free tier of the Gemini API and the speech features built into the browser.
- **Guest demo:** visitors can try one 10-minute interview without an account; limited per address and per day.

| Set up | Report |
|--------|--------|
| ![Setup page with interview type, role, level, length and interviewer](docs/images/setup.png) | ![Report with scores per criterion, each backed by quotes from the answers](docs/images/scores.png) |

<sub>The setup and report screenshots are from the running app with Gemini; the sample answers were written for the demo and
typed. The interviewer picture was captured with sample data.</sub>

## Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser · React 19"]
        STT[Speech recognition]
        TTS[Speech synthesis]
        Avatar[Three.js 3D interviewer]
        TTS -- "word timings" --> Avatar
    end
    subgraph Backend["Spring Boot 4"]
        Rest[REST API]
        Live[Live session<br/>actor + state machine]
        Worker[Evaluation worker]
    end
    Browser <-- "REST /api/v1" --> Rest
    STT -- "answer text (WebSocket)" --> Live
    Live -- "streamed reply" --> TTS
    Rest <--> DB[(PostgreSQL)]
    Live <--> DB
    Worker <--> DB
    Live <--> Gemini[(Gemini Flash)]
    Worker <--> Gemini
```

1. The browser turns speech into text. Only text reaches the backend, never audio.
2. The backend owns the conversation: the question plan, the clock, the transcript and the limits. It streams the reply sentence
   by sentence, so the interviewer starts talking before the reply is complete. The default model,
   `gemini-3.5-flash-lite`, keeps turn latency low.
3. The browser speaks the reply. The word timings of the browser's voice drive the mouth shapes (ARKit and
   viseme morph targets) of the 3D model; timings are estimated when a voice doesn't report them.
4. After the interview, a background job scores the transcript against a fixed rubric and writes the report.

Some engineering decisions:

- **Each live interview is an actor:** one mailbox per session and an explicit state machine instead of locks. A dropped
  connection can come back within two minutes.
- **AI output is checked, not trusted.** Reports must match a schema, and each quote is compared with the transcript.
- **Repeatable scoring.** Rubrics and prompts are versioned files.
- **Built for a free quota.** An interview starts only if the day's remaining requests can cover it.
- **Accessibility:** automated WCAG 2.2 AA checks, keyboard operation, captions and reduced motion.

## Tech stack

| Part | Technology |
|------|------------|
| Frontend | React 19, TypeScript 7, Vite 8, Tailwind CSS 4, React Router 8, Motion, Lenis |
| 3D interviewer | Three.js (GLB models with ARKit and viseme morph targets), React Three Fiber |
| Backend | Java 17, Spring Boot 4.2 (Security, Data JPA, WebSocket, Session), Flyway |
| Database | PostgreSQL 18 |
| AI | Gemini API free tier: `gemini-3.5-flash-lite`, falling back to `gemini-flash-lite-latest` |
| Voice | Web Speech API |
| Tests | JUnit 5, Vitest, Testing Library, axe-core, oxlint |

## Running modes

| Mode | What runs | How |
|------|-----------|-----|
| Full app, on your computer | Spring Boot, PostgreSQL and the Vite dev server on http://localhost:5173, which forwards `/api` requests and the interview's WebSocket to the backend | [Getting started](#getting-started-windows) |
| Hosted | Frontend on Vercel, backend in a container, PostgreSQL 18 | See below |
| Landing page only | No sign-in; the start buttons lead to this repository | Build with `VITE_LANDING_ONLY=true` |

### Password reset and verification emails

Emails go through [Brevo](https://www.brevo.com)'s free tier (300 a day), over HTTPS because free hosts block the mail
ports. Create an account, verify the address you send from, create an API key, then set on the backend:

- `BREVO_API_KEY`: the key
- `MAIL_FROM`: the verified address
- `APP_BASE_URL`: the frontend's address, which the emailed link points to

On your own computer you can set `MAIL_PROVIDER=log` instead: the link is printed to the backend's terminal and log.

### Hosting it

1. **Database:** a PostgreSQL 18 database (the schema uses `uuidv7()`), for example on Neon.
2. **Backend:** build [backend/Dockerfile](backend/Dockerfile) on a container host, with health check `/actuator/health`. Set
   `DB_URL` (with `?sslmode=require`), `DB_USERNAME`, `DB_PASSWORD`, `GEMINI_API_KEY`, and `ALLOWED_ORIGINS` and
   `CORS_ALLOWED_ORIGINS` (both the frontend's address), plus the three email settings above.
3. **Frontend:** import the repository on Vercel with root directory `frontend` ([vercel.json](frontend/vercel.json)), and set
   `VITE_API_BASE_URL` to the backend's address before building (used for the live socket).

When frontend and backend are on different sites (for example `vercel.app` and `onrender.com`), browsers on iPhones,
Safari and others block the backend's cookie. [vercel.json](frontend/vercel.json) therefore forwards `/api` through the
frontend's own address (change the backend address there for your own copy). The live interview's WebSocket still goes
straight to the backend, signed in with a one-time ticket.

## Getting started (Windows)

Everything here is free, and nothing needs a credit card.

1. Install these, if you don't have them:

   - [Git](https://git-scm.com/)
   - [JDK 17 or newer](https://adoptium.net/) (Maven is not needed: the backend brings its own)
   - [Node.js 24 or newer](https://nodejs.org/)
   - [PostgreSQL 18](https://www.postgresql.org/download/windows/). Remember the password you choose for the `postgres` user.

2. Download CallCoach:

   ```powershell
   git clone https://github.com/Achyuth777/callcoach.git
   cd callcoach
   ```

3. Get a free Gemini API key at [Google AI Studio](https://aistudio.google.com/apikey). It runs the interviewer and the reports.

4. Create the database and save your settings. The script asks for the `postgres` password, a new password for CallCoach's own
   database user, and the Gemini key. All prompts are hidden.

   ```powershell
   cd backend
   powershell -ExecutionPolicy Bypass -File db\setup-local.ps1
   ```

   Run it again at any time to change the key or a password. If PostgreSQL uses a port other than 5432, add `-Port 5433`.

5. Install the frontend packages:

   ```powershell
   cd ..\frontend
   npm ci
   ```

6. Start the app in two terminals, both from the project folder.

   ```powershell
   cd backend
   .\mvnw.cmd spring-boot:run
   ```

   ```powershell
   cd frontend
   npm run dev
   ```

7. Open http://localhost:5173 in Chrome or Edge (other browsers cannot recognise speech, so answers are typed there), create an
   account, and allow the microphone when the interview asks for it.

To work on the pages without a key or quota, set `LLM_PROVIDER=fake` in `backend/.env`: the interviewer then says placeholder
sentences.

## Environment variables

The backend reads these from `backend/.env` or from the real environment, which takes precedence. `backend/.env` holds your
passwords and key: it is git-ignored, so keep it that way, and never put the key in the frontend. The setup script writes the
important settings; [backend/.env.example](backend/.env.example) is the template.

| Variable | Default | Required | Purpose |
|----------|---------|----------|---------|
| `DB_URL` | `jdbc:postgresql://localhost:5432/callcoach` | No | Database address |
| `DB_USERNAME` | `callcoach` | No | Database user |
| `DATABASE_URL_UNPOOLED`, `DATABASE_URL` | none | No | Neon's connection string, used instead of the three `DB_*` settings when `DB_URL` is unset |
| `DB_PASSWORD` | none | **Yes** | Database password; the backend does not start without it |
| `SERVER_ADDRESS` | `127.0.0.1` | No | Address the backend listens on (only this computer) |
| `SERVER_PORT` | `8080` | No | Backend port |
| `PORT` | none | No | Set by container hosts; wins over `SERVER_PORT` |
| `SPRING_PROFILES_ACTIVE` | none | When hosted | `prod` listens on `0.0.0.0` and logs to stdout |
| `FORWARD_HEADERS_STRATEGY` | `none` (`framework` in prod) | No | How the proxy's forwarded headers are read |
| `CORS_ALLOWED_ORIGINS` | empty | When hosted apart | Frontend origins allowed to call the API |
| `COOKIE_SAME_SITE` | `lax` | No | `none` when frontend and backend are on different sites |
| `DB_POOL_SIZE` | `5` | No | Database connections in the prod profile |
| `GEMINI_API_KEY` | empty | For real interviews | Gemini key from Google AI Studio |
| `LLM_PROVIDER` | `gemini` | No | `fake` gives placeholder replies with no network |
| `GEMINI_PRIMARY_MODEL` | `gemini-3.5-flash-lite` | No | Model tried first |
| `GEMINI_FALLBACK_MODEL` | `gemini-flash-lite-latest` | No | Tried when the first fails; empty means none |
| `LLM_DAILY_REQUESTS` | `400` | No | Gemini requests per day for the whole app |
| `BREVO_API_KEY` | empty | For password reset | Key of the email service |
| `MAIL_FROM` | empty | For password reset | Sender address verified with Brevo |
| `MAIL_PROVIDER` | `brevo` | No | `log` prints the email instead; refused in the prod profile |
| `REQUIRE_EMAIL_VERIFICATION` | `false`, `true` in prod | No | Unconfirmed accounts cannot start interviews |
| `GUEST_MAX_PER_DAY` | `30` | No | Demo accounts in any 24 hours, for everyone together |
| `APP_BASE_URL` | `http://localhost:5173` | When hosted | Frontend address used in emailed links |
| `ALLOWED_ORIGINS` | `http://localhost:5173` | No | Origins allowed to open the interview socket |
| `LOG_FILE` | `logs/callcoach.log` | No | Log file, relative to `backend/` |
| `COOKIE_SECURE` | `true` | No | Marks the session cookie `Secure` |
| `API_DOCS_ENABLED` | `false` | No | Serves the OpenAPI description |

## API and protocols

- **REST,** under `/api/v1`, with a session cookie and CSRF protection: [contracts/openapi.json](contracts/openapi.json).
- **Live interview,** a WebSocket at `/api/v1/interviews/{id}/live`:
  [contracts/realtime-protocol.md](contracts/realtime-protocol.md).

## Testing and quality

| Command | Run in | What it does | Needs database |
|---------|--------|--------------|----------------|
| `.\mvnw.cmd test` | `backend/` | Backend unit tests (`*Test`) | No |
| `.\mvnw.cmd verify` | `backend/` | Unit and integration tests (`*IT`) | Yes |
| `npm test` | `frontend/` | Frontend tests (Vitest) | No |
| `npm run lint` | `frontend/` | Lint (oxlint) | No |
| `npm run build` | `frontend/` | Type check and production build | No |
| `$env:VITE_LANDING_ONLY='true'; npm run build` | `frontend/` | The landing-only build (clear the variable afterwards) | No |
| `npm run api:types` | `frontend/` | Regenerates the API types from `contracts/openapi.json` | No |
| `.\mvnw.cmd test "-Dtest=EvaluatorQualityCheck"` | `backend/` | Scores made-up interviews with real Gemini; uses the free quota | No |

## Security and privacy

- **Sessions** are kept on the server, behind an HttpOnly, SameSite cookie. State-changing requests need a CSRF token.
- **Rate limits** on sign-in (10 attempts a minute) registration (5 an hour) and password reset (5 requests an hour, 3 emails an hour per account), and a daily AI request budget.
- **Owner-only access:** another user's interview is answered as "not found".
- **Content Security Policy:** the built pages load only the site's own files (plus `blob:` for the textures inside the 3D
  models).
- **Consent:** you accept a consent screen before your first interview.
- **Guest demo:** temporary accounts, 3 an hour per address and a daily cap for everyone, deleted with their data after a day.
- **No audio** is stored or sent to the CallCoach backend. Only text reaches Gemini. In Chrome and Edge, speech recognition can
  send audio to the browser's maker.
- **Your answers go to Google.** On the Gemini free tier, Google may use them to improve its products. Avoid sharing personal
  details.
- **Password reset:** the link's token is stored only as a hash, the answer is the same whether or not an account exists,
  and a reset signs the account out everywhere.
- **Deletion:** you can delete a single interview, or your whole account.

## Troubleshooting

| What you see | What to do |
|--------------|------------|
| "PostgreSQL refused the user name or password" when the backend starts | Run the setup script again (step 4) |
| "PostgreSQL cannot be reached" when the backend starts | Start the `postgresql-x64-18` service in Windows Services |
| Port 8080 is in use | Another backend is still running. Close its terminal |
| "CallCoach could not start. Cannot reach the server" in the browser | Start the backend, or wait until it has started |
| The interviewer is not available or could not reply, every time | The Gemini key is missing or wrong. Run the setup script again, then restart the backend |
| A portrait instead of the 3D interviewer | The model did not load. Check `frontend/public/avatars/` |
| An error with "Reference: 1a2b3c4d" | Look that reference up in the log, see below |

## AI quota and logs

All users share one free Gemini quota. Set `LLM_DAILY_REQUESTS` a little below the daily limit that Google AI Studio shows for
your account. Admins see the usage on the Account page. To make an account an admin, run this in the `callcoach` database, then
sign in again:

```sql
UPDATE users SET role = 'ADMIN' WHERE email = 'you@example.com';
```

The backend writes to the terminal and to `backend/logs/callcoach.log` (kept for 2 weeks, at most 50 MB). Each line starts with
the web request's id, then the interview's. Logs hold ids, counts and timings, not answers, names, emails, passwords or keys.

```powershell
Select-String -Path backend\logs\callcoach.log -Pattern "1a2b3c4d" -Context 0,20
```

## Documentation

| Document | What it covers |
|----------|----------------|
| [Product requirements](docs/PRD.md) | Who it is for, and what it must do |
| [Architecture](docs/ARCHITECTURE.md) | The original design. Where the code differs, the decision records say why |
| [Decision records](docs/decisions/) | Each important choice, its reasons and its measurements |
| [Plan](docs/PLAN.md) | What was built in each phase |

```
backend/     Spring Boot application (prompts, rubrics, personas and migrations in src/main/resources; setup script in db/)
frontend/    React application (3D models in public/avatars)
contracts/   REST API (OpenAPI) and the WebSocket protocol
docs/        requirements, architecture and decision records
spikes/      early experiments, not part of the app
```

## Status and limits

- It can be hosted.
- Voice answers need Chrome or Edge, and phones are not supported. Interviews are in English.
- The two interviewers differ in style: Priya is close to photorealistic, Alex is a stylised character.
- The 3D models are about 3 MB (Alex) and 14 MB (Priya), so the first interview can take a moment to show them.
- Most testing used typed answers. Long spoken interviews need more real-world testing.
- Scores come from an AI and are for practice. They can be wrong, and they don't predict a hiring decision. Pace and filler words
  are estimates and don't count towards the score.

## License

The code is [MIT](LICENSE). The two 3D avatar models are **not**: they are third-party files for non-commercial use only. See
[their sources and terms](frontend/public/avatars/LICENSE.md).
