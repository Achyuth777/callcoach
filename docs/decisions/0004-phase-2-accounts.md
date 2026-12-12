# ADR 0004: Phase 2 accounts: sessions, CSRF, rate limits

- **Status:** ACCEPTED
- **Date:** 2026-12-09
- **Related:** [ARCHITECTURE.md](../ARCHITECTURE.md) §6 (users), §7.1 (auth endpoints), §8 (security), D4 (sessions)
- **Supersedes:** the Bucket4j choice in ARCHITECTURE §4 and §8

## Context

Phase 2 adds register, login, logout, the current user, consent (FR-2) and account deletion (FR-3), with the
server-side sessions chosen in D4.

## Decisions

| # | Decision | Why |
|---|---|---|
| 1 | **Spring Session JDBC** stores sessions in PostgreSQL. Flyway owns its tables (V2); Spring's schema init is off. | Sessions survive backend restarts, and one user's sessions can be found and deleted by principal name (FR-3). No extra service. |
| 2 | The principal's name is the **user id**, not the email. | Stable key for `spring_session.principal_name`. |
| 3 | **JSON login endpoint** (`POST /auth/login`), not form login. It authenticates with `AuthenticationManager`, rotates the session id (`changeSessionId`), saves the security context explicitly, and issues a new CSRF token. | An SPA needs JSON and Problem Details, not redirects. Spring Security 6+ does not save the context automatically for custom logins. |
| 4 | **CSRF on every state-changing request, login and register included.** Token in the session; the SPA reads it from `GET /auth/csrf` and refetches after login, logout and account deletion. The client retries once on a CSRF 403. | Protects against login CSRF too. The token never sits in a cookie readable by scripts. |
| 5 | Cookie `SESSION`: `HttpOnly; Secure; SameSite=Lax`, 2 h idle timeout. `Secure` stays on in development: browsers accept it on `http://localhost`. `COOKIE_SECURE=false` exists for unusual setups. | ARCHITECTURE §8. Verified in the browser. |
| 6 | **Own in-memory token bucket** (`TokenBucketRateLimiter`, ~80 lines, unit-tested) instead of Bucket4j. Login 10/min and registration 5/hour per client address, configurable. | One instance in v1; avoids a dependency for something this small. Bounded memory. Revisit if the backend ever runs as several instances. |
| 7 | Passwords: 12 characters to **72 UTF-8 bytes** (BCrypt's limit), BCrypt cost 10. | Longer input would be silently cut by BCrypt; Spring Security rejects it. |
| 8 | Security errors (401, 403, CSRF, 429) are rendered by `GlobalExceptionHandler` through the `HandlerExceptionResolver`. | One Problem Details format for every error. |
| 9 | Consent is versioned (`callcoach.consent.current-version`, matched by `CONSENT_VERSION` in the frontend). Accepting an outdated version is a 400. | Changing the text asks every user again. |
| 10 | No router library yet: the frontend switches screens from the auth state (sign in, register, consent, account). | Phase 3 brings real pages and adds the router then. |

## Known limits (recorded, not fixed)

- Rate limits are per client address only: no per-account lockout yet. Behind a reverse proxy, forwarded headers must be configured first, or every client shares one address.
- Registration answers 409 for an email that already exists, which reveals that it is registered. Accepted for v1 (rate-limited); revisit if email verification is added.
- No email verification or password reset in v1.

## Verification (2026-12-09)

- Backend `mvnw verify`: 24/24. Unit: 11 (error format 3, rate limiter 5, password policy 3). Integration against PostgreSQL: 13 (`ApplicationIT` 4, `AuthFlowIT` 9: register/login/me/logout with session rotation, same answer for wrong password and unknown email, CSRF required, unique email ignoring case, field errors, 401 without session, consent version, deletion removes the user and all its sessions, login rate limit with `Retry-After`).
- Frontend: 16/16 tests (API client 5, auth screens 6, backend status 5), lint and build clean.
- Browser (Chrome, local): register → consent → account page → reload keeps the session → sign out → sign in (consent remembered) → delete account → signed out. Session cookie not readable from JavaScript.
