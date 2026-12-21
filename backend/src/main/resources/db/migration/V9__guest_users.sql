-- Guest Demo Mode: short-lived accounts for visitors. The index serves the daily cap and the cleanup.

ALTER TABLE users ADD COLUMN is_guest boolean NOT NULL DEFAULT false;
CREATE INDEX users_guest_created_idx ON users (is_guest, created_at);
