# ADR 0005: Phase 3 interview domain: setup, history, contract

- **Status:** ACCEPTED
- **Date:** 2026-12-09
- **Related:** [ARCHITECTURE.md](../ARCHITECTURE.md) §5 (layout), §6 (schema), §7.1 (REST), §12 (Phase 3); PRD FR-10, FR-11, FR-13, FR-44, FR-50
- **Supersedes:** keyset history paging (§6), `NOT NULL prompt_version / llm_model` (§6), `openapi-typescript` as a project dependency (§4)

## Context

Phase 3 lets a signed-in user set up interviews, see their history, open one, read its transcript and delete it.
The live interview itself is Phase 4.

## Decisions

| # | Decision | Why |
|---|---|---|
| 1 | **V3** adds `interviews` and `interview_turns` as in §6. `prompt_version` and `llm_model` are **nullable until the session starts**, enforced by `CHECK (status = 'CREATED' OR both set)`. | Which model answers is only known at start (Gemini or the fallback). Recording a guess at creation would be wrong data. |
| 2 | **Ownership in every query** (`findByIdAndUserId`, `findOwnedForUpdate`). Someone else's interview is **404**, never 403. | Ids cannot be probed. Covered by `InterviewFlowIT.anotherUsersInterviewIsNotFound`. |
| 3 | **Create** locks the user row (`SELECT … FOR UPDATE`), then checks consent (403 `Consent required`), then the daily limit (429 with `Retry-After` until the reset), then inserts. | Two parallel requests cannot both take the last slot. |
| 4 | The **quota day is Pacific time** (`America/Los_Angeles`), like Gemini's free-tier reset. `GET /me/usage` returns `{day, interviewsToday, dailyInterviewLimit, resetsAt}`. | Both limits roll over at the same moment. |
| 5 | **Personas are files** (`resources/personas/<key>.yaml`: name, style, description, voice hints, avatar key), loaded and validated at startup by `PersonaCatalog`. A bad file stops startup. Two at launch: Alex (friendly), Priya (demanding). An interview whose persona file was later removed still shows. | Content stays versioned with the code; no admin UI needed. |
| 6 | **History paging is offset-based** (`page`, `size` ≤ 50), ordered `created_at DESC, id DESC`, served by the `(user_id, created_at DESC, id)` index. | A user has tens to hundreds of interviews, so offset cost is negligible, and numbered pages are simpler for the UI. Revisit only if one user reaches thousands. |
| 7 | **Transcript** reads `interview_turns` with `JdbcClient` (no entity): turns are written by the live session in Phase 4 and are read-only here. Word timings are never sent to the browser. | Smallest code for a read-only view. |
| 8 | Deleting an interview that is `IN_PROGRESS` is **409**; otherwise turns go by cascade. | A live session must end first. |
| 9 | **OpenAPI contract**: springdoc (`webmvc-api`, no Swagger UI) serves `/v3/api-docs` only when `API_DOCS_ENABLED=true`. `OpenApiContractIT` writes the committed `contracts/openapi.json` on every `mvnw verify`. | One source of truth for REST types; nothing extra exposed in production. |
| 10 | **TypeScript types**: `npm run api:types` runs `openapi-typescript` 7.13 through `npx` with its own TypeScript 5.9, and `--properties-required-by-default`. Fields that can be null are marked in the backend (`@Schema(types = {…, "null"})`). | `openapi-typescript` requires TypeScript 5's compiler API and cannot be installed next to the project's TypeScript 7. Running it isolated keeps the project's dependencies clean. |
| 11 | **react-router 8** (declarative routes: `/interviews`, `/interviews/new`, `/interviews/:id`, `/account`). The history filter and page live in the URL. No data-fetching library: a small `useResource` hook loads page data and ignores stale answers. | Real pages and shareable URLs; TanStack Query can come later if caching becomes useful. |

## Known limits (recorded, not fixed)

- **Deleting an interview frees its slot in today's quota**, because the quota counts today's rows. That is harmless now (creating costs nothing), but Phase 4 must count **started** interviews in a ledger that deletion does not touch (`usage_events`), before any LLM call is made.
- The microphone check (FR-12) belongs to the voice phase (5).
- The overall score in the history list arrives with evaluations (Phase 7).

## Verification (2026-12-09)

- Backend `mvnw verify`: **42/42**. New: `InterviewFlowIT` 11 against PostgreSQL (options, sign-in required, consent required, create/list/view/delete, other user → 404 on view/transcript/delete/list, unknown id, field errors, daily limit + usage, newest-first/filter/paging, transcript order, no delete while in progress), `PersonaCatalogTest` 3, `DailyInterviewQuotaTest` 3 (Pacific day boundary, Retry-After, zero limit), `OpenApiContractIT` 1.
- Frontend: **23/23** tests (new: setup create, field errors, quota used up, history list and filter, empty history, interview 404, transcript and delete), lint and build clean.
- Browser (local): register → consent → empty history → set up a behavioural interview with Priya → detail page → history lists it, usage shows 2 of 3 → delete → history empty, old URL shows "Interview not found" → test account deleted.
