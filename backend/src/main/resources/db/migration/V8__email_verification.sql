-- Email verification. Accounts that already exist were made before it and count as verified.

ALTER TABLE users ADD COLUMN email_verified_at timestamptz;
UPDATE users SET email_verified_at = now();

-- Like password_reset_tokens: one unused link per user, stored as a SHA-256 only.
CREATE TABLE email_verification_tokens (
    token_hash char(64)    PRIMARY KEY,
    user_id    uuid        NOT NULL UNIQUE REFERENCES users ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
);
