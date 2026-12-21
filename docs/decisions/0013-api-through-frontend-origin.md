# 0013: API through the frontend's origin, tickets for the live socket

Date: 2026-12-21. Status: accepted.

## Context
The frontend (Vercel) and backend (Render) are on different sites, so the session cookie was third-party. Browsers on
iPhones and Safari block it: every state-changing request failed with "Invalid CSRF token".

## Decision
- Vercel rewrites `/api` to the backend, which makes the cookie first-party. No custom domain, no cost.
- Vercel does not forward the WebSocket, so it connects to the backend directly with a one-time ticket
  (random, 30 seconds, one interview, dropped on sign-out, held in memory).

## Consequences
- The backend's address is written in `frontend/vercel.json`.
- REST requests make one more hop, and are limited by Vercel's proxy timeout while the backend is waking up.
- The ticket is in the socket's address and could appear in the backend host's request log; it is useless once used.
- Everyone signs in again once after this change.
