# 0014: Guest demo mode

## Context

Recruiters and visitors should be able to try an interview without creating an account, while the free Gemini
quota stays protected.

## Decision

- `POST /api/v1/auth/guest` creates a temporary `users` row (`is_guest`, address under `@guest.invalid`) and signs
  it in the same way as a normal sign-in, so sessions, CSRF, consent and the socket tickets need nothing new.
- Guests give consent themselves. They count as email-verified, because the address cannot receive mail.
- One 10-minute interview, set up within 2 hours of starting the demo, and started once.
- 3 demo accounts an hour per address, and `GUEST_MAX_PER_DAY` (30) in any 24 hours for everyone. A database
  advisory lock keeps concurrent requests from going over the cap.
- No password reset and no account deletion for guests: deleting would give back a place under the daily cap.
- An hourly job deletes guests older than 24 hours, with their sessions and interviews. The usage ledger stays.

## Consequences

- Someone who changes address can take several places, so the daily cap can be used up by one person. The limit on
  AI requests still protects the quota.
- The per-address limit is held in memory and restarts with the server; the daily cap is in the database.
