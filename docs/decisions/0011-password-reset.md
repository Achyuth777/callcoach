# 0011: Password reset by emailed link

Date: 2026-12-21. Status: accepted.

## Decision
- A random 256-bit token, stored as SHA-256 only, one per account, valid for 30 minutes and usable once.
- The link carries it in the URL fragment, so it is not sent to the frontend's host.
- The request is always accepted; the account lookup and the email happen on a background thread.
- A reset deletes all of the account's sessions.
- Email goes through `EmailSender`; the implementation is Brevo's HTTPS API (free, no card, 300 a day). The free
  backend host blocks SMTP ports.

## Consequences
- A new external service, which sees users' email addresses and the reset message.
- Sending from a free mail address without an own domain may land in spam.
- The email queue and limits are in memory: a restart drops queued messages and resets the counts.
