-- Phase 4: usage ledger (ARCHITECTURE §6). Rows survive interview deletion (interview_id SET NULL) and account
-- deletion (user_id SET NULL, no personal data), so deleting an interview never gives back a daily slot and
-- free-tier totals stay accurate.

CREATE TABLE usage_events (
    id           bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id      uuid        REFERENCES users ON DELETE SET NULL,
    interview_id uuid        REFERENCES interviews ON DELETE SET NULL,
    provider     text        NOT NULL CHECK (length(provider) BETWEEN 1 AND 40),   -- CALLCOACH, GEMINI, ...
    unit         text        NOT NULL CHECK (unit IN ('INTERVIEW_STARTS', 'REQUESTS', 'INPUT_TOKENS', 'OUTPUT_TOKENS')),
    quantity     bigint      NOT NULL CHECK (quantity >= 0),
    created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX usage_events_user_unit_created_idx ON usage_events (user_id, unit, created_at);  -- daily limit
CREATE INDEX usage_events_interview_idx ON usage_events (interview_id);
CREATE INDEX usage_events_created_brin ON usage_events USING brin (created_at);                -- daily totals
