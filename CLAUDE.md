# CallCoach – Engineering Instructions

## Project overview
CallCoach is an AI-powered mock interview platform with a conversational virtual human interviewer.
Users practise technical, HR, behavioural and system design interviews through voice conversations.

## Technology stack
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Three.js, React Three Fiber where appropriate
- **Backend:** Java, Spring Boot, Spring Security, Spring Data JPA, PostgreSQL
- **AI and voice (zero cost, see `docs/decisions/0003-zero-cost-stack.md`):** Gemini API free tier
  (interview intelligence, backend only) with a free fallback LLM behind the same interface; browser Web Speech API
  (speech recognition and interviewer voice); TalkingHead word-based lip sync.
- **Cost rule:** the project must stay free to build and use. No paid services, no paid plans, and no AI models
  run locally. Any new external service needs a free tier with no credit card.

## Architecture principles
- Keep frontend and backend independently maintainable.
- Use REST APIs for normal application operations.
- Use WebSockets or streaming HTTP where real-time communication requires them.
- Keep AI provider integrations behind service interfaces.
- Never expose API keys to the frontend.
- Store secrets in environment variables.
- Use DTOs instead of exposing database entities.
- Implement clear exception handling.
- Validate all incoming requests.

## Development workflow
1. Understand the requirements.
2. Research unfamiliar technologies.
3. Create an implementation plan.
4. Review architecture before implementation.
5. Write tests.
6. Implement one feature at a time.
7. Run tests and builds.
8. Review security and performance.
9. Document significant decisions (in `docs/decisions/`).

## Code quality
- Use clean, modular, maintainable code.
- Follow SOLID principles where appropriate.
- Avoid unnecessary abstractions.
- Avoid duplicated business logic.
- Prefer readable code over clever code.
- Never introduce dependencies without justification.

## AI development rules
- Do not hardcode AI responses.
- Handle API timeouts and failures.
- Implement sensible retries and usage limits.
- Keep interview evaluation criteria consistent.
- Separate AI prompts from application business logic.
- Do not claim that voice-based confidence or emotion scores are objective measurements.

## Security
- Never commit .env files or credentials.
- Protect authenticated endpoints.
- Validate file uploads.
- Apply rate limiting to expensive AI endpoints.
- Restrict access to users' interview records.

## Important instruction
Do not implement the entire application in one pass.
Build incrementally, verify every milestone, and explain important engineering decisions.
The milestone plan lives in `docs/PLAN.md`.

## Local environment notes (as of 2026-12-08)
- JDK 17 and Node 24 / npm 12 are installed.
- Maven is not installed globally: use the Maven wrapper (`mvnw`) in `backend/`.
- PostgreSQL 18 runs natively as a Windows service (`postgresql-x64-18`); `psql` is at
  `C:\Program Files\PostgreSQL\18\bin\psql.exe` (not on PATH). Docker is not used.
- Backend unit tests: `mvnw test` (no DB). Integration tests `*IT`: `mvnw verify` (needs DB and `backend/.env`).
