# 0012: Email verification

Date: 2026-12-21. Status: accepted.

## Decision
- Registration emails a single-use link, valid for 24 hours. Confirming takes a click on the page it opens.
- An unconfirmed account can sign in but cannot create or start an interview. The requirement is a setting:
  on in the `prod` profile, off by default for local development.
- Accounts that existed before migration V8 count as confirmed.
- A completed password reset also confirms the address.
- Password reset and verification share `EmailedLinks` (hashed tokens, one sender thread, 250 emails a day).

## Consequences
- Signing up now depends on the email arriving; it may land in spam.
- Someone can still register another person's address, but cannot use the account, and the owner can take it over
  with "Forgot password".
