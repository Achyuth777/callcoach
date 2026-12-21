# CallCoach

**Practise job interviews out loud, with an AI interviewer that listens, asks follow-up questions and then shows you, in your
own words, what to improve.**

**Live landing page:** [call-coach-v1.vercel.app](https://call-coach-v1.vercel.app/). The full app (voice interviewer, reports) runs locally; see [Getting started](#getting-started-windows).

![Java 17](https://img.shields.io/badge/Java-17-437291)
![Spring Boot 4](https://img.shields.io/badge/Spring_Boot-4-6DB33F)
![React 19](https://img.shields.io/badge/React-19-149ECA)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6)
![PostgreSQL 18](https://img.shields.io/badge/PostgreSQL-18-4169E1)
![License: MIT](https://img.shields.io/badge/License-MIT-lightgrey)

![The interview room: the animated interviewer Priya asks a follow-up question about the candidate's last answer](docs/images/interview-room.png)

Reading interview questions is easy. Answering them aloud, to a face, with a clock running, is the part people don't get to
practise. CallCoach gives you that practice, and costs nothing to run: it uses the free tier of the Gemini API and the speech
features built into the browser. The live conversation uses Gemini Flash (`gemini-3.5-flash-lite`) to keep turn latency
low enough for responsive lip sync.

## What it does

- **Four interview types:** technical, HR, behavioural and system design, for your target role, level and length (10 to 45 minutes).
- **A real conversation.** The interviewer works from a question plan but reacts to what you say: it follows up, moves on and
  wraps up in time. You can choose a friendly or a demanding interviewer.
- **Voice or typing.** Speak in Chrome or Edge with live captions, or type in any desktop browser.
- **An animated 3D interviewer** with lip sync, blinking, eye contact, nods and gestures.
- **A report with evidence.** Every score has feedback and quotes from your own answers, linked to the transcript.
- **Progress over time:** score trends per interview type, and what to work on next.

| Set up | Report |
|--------|--------|
| ![Setup page with interview type, role, level, length and interviewer](docs/images/setup.png) | ![Report with scores per criterion, each backed by quotes from the answers](docs/images/scores.png) |

<sub>Screenshots from the running app with Gemini. The sample answers were written for the demo and typed.</sub>

## How it works

```mermaid
flowchart LR
    subgraph Browser["Browser · React + TypeScript"]
        Mic([Microphone]) --> STT[Speech recognition]
        TTS[Speech synthesis] --> Avatar[3D interviewer<br/>lip sync + behaviour]
    end
    subgraph Backend["Backend · Spring Boot"]
        Live[Live session<br/>actor + state machine]
        Worker[Evaluation worker]
    end
    STT -- "answer text (WebSocket)" --> Live
    Live -- "streamed reply" --> TTS
    Live <--> Gemini[(Gemini API)]
    Worker <--> Gemini
    Live --> DB[(PostgreSQL)]
    DB <--> Worker
```

1. The browser turns speech into text. Only text reaches the backend, never audio.
2. The backend owns the conversation: the question plan, the clock, the transcript and the limits. It streams Gemini's reply
   sentence by sentence, so the interviewer starts talking before the reply is complete.
3. The browser speaks the reply, and the avatar moves its mouth to the words.
4. After the interview, a background job scores the transcript against a fixed rubric and writes the report.

## Engineering highlights

- **Each live interview is an actor.** One mailbox per session and an explicit state machine replace locks. A dropped connection
  can come back within two minutes, and interviews left behind by a crash are closed automatically.
- **AI output is checked, not trusted.** Reports must match a schema, and each quote is compared with the transcript. The
  AI gets one chance to correct itself; a quote that still can't be found is left out.
- **Repeatable scoring.** Rubrics and prompts are versioned files. Scoring one behavioural transcript five times gave overall
  scores within 0.4 points on a 5-point scale.
- **Built for a free quota.** An interview starts only if the day's remaining requests can cover it, and reports that hit the limit
  wait for the reset instead of failing.
- **Providers are replaceable.** The AI, the voice and the avatar each sit behind an interface, with fakes for tests.
- **Security:** server-side sessions, CSRF protection, rate limits, owner-only access to interviews, and a Content Security Policy.
- **Accessibility:** automated WCAG 2.2 AA checks, keyboard operation, captions and reduced motion.
- **Traceable.** One id in the logs shows a whole interview across threads. Answers and personal data are not logged.

## Tech stack

| Part | Technology |
|------|------------|
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4, Three.js with React Three Fiber |
| Backend | Java 17, Spring Boot 4 (Security, Data JPA, WebSocket), Flyway |
| Database | PostgreSQL 18 |
| AI and voice | Gemini API (free tier), Web Speech API |
| Tests | JUnit 5, Vitest, Testing Library, axe-core |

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

4. Create the database and save your settings. The script asks for the `postgres` password, a new password for
   CallCoach's own database user, and the Gemini key. All prompts are hidden.

   ```powershell
   cd backend
   powershell -ExecutionPolicy Bypass -File db\setup-local.ps1
   ```

   Run it again at any time to change the key or a password; your data and other settings stay. If PostgreSQL uses
   another port than 5432, add `-Port 5433`.

5. Install the frontend packages:

   ```powershell
   cd ..\frontend
   npm install
   ```

The settings are in `backend/.env`. That file holds your passwords and key: it is git-ignored, so keep it that way, and
never copy the key into the frontend. [backend/.env.example](backend/.env.example) lists every setting.

### Run it

Use two terminals, both from the project folder.

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

```powershell
cd frontend
npm run dev
```

Then open http://localhost:5173 in Chrome or Edge (the other browsers cannot recognise speech, so answers are typed there),
create an account, and allow the microphone when the interview asks for it.

[frontend/vercel.json](frontend/vercel.json) deploys only the landing page to Vercel (set the root directory to `frontend`). It
builds with `VITE_LANDING_ONLY=true`: no sign-in, and the start buttons lead to this page.

To work on the pages without a key or quota, set `LLM_PROVIDER=fake` in `backend/.env`: the interviewer then says placeholder
sentences.

### Troubleshooting

| What you see | What to do |
|--------------|------------|
| "PostgreSQL refused the user name or password" when the backend starts | Run the setup script again (step 4) |
| "PostgreSQL cannot be reached" when the backend starts | Start the `postgresql-x64-18` service in Windows Services |
| Port 8080 is in use | Another backend is still running. Close its terminal |
| "CallCoach could not start. Cannot reach the server" in the browser | Start the backend, or wait until it has started |
| An error that the interviewer is not available or could not reply, every time | The Gemini key is missing or wrong. Run the setup script again, then restart the backend |
| An error with "Reference: 1a2b3c4d" | Look that reference up in the log, see below |

### AI quota

All users share one free Gemini quota. `LLM_DAILY_REQUESTS` in `backend/.env` (default 400) is how many requests the app
may plan for per day; set it a little below the daily limit that Google AI Studio shows for your account.

Admins see the usage on the Account page. To make an account an admin, run this in the `callcoach` database, then sign in again:

```sql
UPDATE users SET role = 'ADMIN' WHERE email = 'you@example.com';
```

### Logs

The backend writes to the terminal and to `backend/logs/callcoach.log` (older days are kept for 2 weeks, at most 50 MB).
Each line starts with two ids in brackets: the web request, then the interview (`-` when there is none).

```powershell
# One failed request, by the reference shown in the browser
Select-String -Path backend\logs\callcoach.log -Pattern "1a2b3c4d" -Context 0,20
```

```powershell
# Everything about one interview. Its id is in the address bar: /interviews/<id>
Select-String -Path backend\logs\callcoach.log -Pattern "01a268bf-38f1-7440-90f9-0d32ec9e1aa2"
```

Logs hold ids, counts and timings. CallCoach does not write answers, names, emails, passwords or keys to them.

## Tests

225 backend tests (57 of them against a real PostgreSQL) and 204 frontend tests.

| Command | Runs | Needs database |
|---------|------|----------------|
| `.\mvnw.cmd test` (in `backend/`) | Backend unit tests (`*Test`) | No |
| `.\mvnw.cmd verify` (in `backend/`) | Unit + integration tests (`*IT`) | Yes |
| `npm test` (in `frontend/`) | Frontend unit tests (Vitest) | No |
| `npm run lint` (in `frontend/`) | Frontend linter (oxlint) | No |
| `npm run build` (in `frontend/`) | Type check + production build | No |
| `.\mvnw.cmd test "-Dtest=EvaluatorQualityCheck"` (in `backend/`) | Scores made-up interviews with real Gemini; uses the free quota | No |
| `npm run api:types` (in `frontend/`) | Regenerates `src/api/generated/openapi.d.ts` from `contracts/openapi.json` (which `mvnw verify` rewrites) | No |

## Project structure

```
backend/     Spring Boot application
  src/main/resources/   prompts, rubrics, interviewer personas, database migrations
  db/                   local setup script
frontend/    React application
contracts/   REST API (OpenAPI) and the live interview's WebSocket protocol
docs/        requirements, architecture and decision records
spikes/      early experiments, not part of the app
```

## Documentation

| Document | What it covers |
|----------|----------------|
| [Product requirements](docs/PRD.md) | Who it is for, and what it must do |
| [Architecture](docs/ARCHITECTURE.md) | The original design. Where the code differs, the decision records say why |
| [Decision records](docs/decisions/) | Each important choice, its reasons and its measurements |
| [WebSocket protocol](contracts/realtime-protocol.md) | Messages between the room and the backend |
| [Plan](docs/PLAN.md) | What was built in each phase |

## Status and limits

All planned features of version 1 are built. Good to know before you use it:

- It is made to run on your own computer. Hosting it for others still needs HTTPS, email verification and password reset.
- Voice answers need Chrome or Edge, and phones are not supported. Interviews are in English.
- Most testing used typed answers. Long spoken interviews need more real-world testing.
- Scores come from an AI and are for practice. They can be wrong, and they don't predict a hiring decision. Pace and filler words
  are estimates and don't count towards the score.
- **Privacy:** your answers are sent to Google's Gemini API. On the free tier, Google may use them to improve its products. In
  Chrome and Edge, speech recognition can also send audio to the browser's maker. Avoid sharing personal details.

## License

[MIT](LICENSE)
