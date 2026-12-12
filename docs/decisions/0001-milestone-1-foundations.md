# 0001 – Milestone 1 foundations

Date: 2026-12-08 · Status: accepted

## Decisions

**Spring Boot 4.2 on Java 17.** This is the current Spring Boot release, and Java 17 is the installed JDK. Boot 4 supports Java 17, so no JDK upgrade is needed. Moving to Java 21 later would allow virtual threads, which are useful for long-lived AI/streaming calls. It is not needed yet.

**Native PostgreSQL 18, no Docker.** This was your choice, and PostgreSQL 18 was already installed as a Windows service. Integration tests (`*IT`, run by `mvnw verify`) use this local database. Unit tests (`*Test`, run by `mvnw test`) need no database, so they always run.

**Flyway owns the schema** (`ddl-auto: validate`). Schema changes are reviewed SQL files, not Hibernate guesses. Hibernate only checks that entities match the schema.

**Secrets come from environment variables.** `application.yml` reads `DB_*` variables. For local convenience, Spring imports `backend/.env` (git-ignored) as a properties file. This needs no extra library, and real environment variables still take precedence. `DB_PASSWORD` has no default, so a missing secret fails at startup instead of falling back to a weak value.

**One error format: RFC 9457 Problem Details.** `GlobalExceptionHandler` returns `application/problem+json` for every error. Validation errors list the failing fields. Unexpected errors are logged on the server and return a generic message, so stack traces and internal messages never reach clients.

**Health via Spring Boot Actuator, minimal exposure.** Only `/actuator/health` is exposed, and `show-details: never`. The endpoint reports UP/DOWN, including whether the database is reachable, without revealing infrastructure details.

**Dev proxy instead of CORS.** In development the Vite server forwards `/api` and `/actuator` to the backend. The browser only sees one origin: there's no CORS configuration to get wrong, and no backend URL in the frontend bundle. Production will put both behind one origin (a reverse proxy), which is decided in milestone 8.

**Dependencies added and why**

| Dependency | Why |
|------------|-----|
| spring-boot-starter-actuator | Health checks, including database reachability |
| spring-boot-starter-flyway + flyway-database-postgresql | Versioned schema migrations |
| spring-boot-starter-validation | Request validation (required by the rules) |
| spring-boot-starter-data-jpa + postgresql | Persistence (stack requirement) |
| tailwindcss + @tailwindcss/vite | Styling (stack requirement) |
| vitest, jsdom, @testing-library/react, @testing-library/jest-dom (dev) | Frontend component tests |

Spring Security is deliberately **not** added yet. It arrives with milestone 2, so it can be built and tested as its own feature.
