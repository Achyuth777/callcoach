-- Forgot password: one unused link per user. Only the SHA-256 of the token is stored, so a copy of this table
-- cannot be used to reset anything.

CREATE TABLE password_reset_tokens (
    token_hash char(64)    PRIMARY KEY,
    user_id    uuid        NOT NULL UNIQUE REFERENCES users ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
);
