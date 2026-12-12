-- Phase 3: interviews and their transcripts (ARCHITECTURE §6).
-- Evaluations and usage events arrive with their phases (V4+).

CREATE TABLE interviews (
    id                         uuid        PRIMARY KEY DEFAULT uuidv7(),
    user_id                    uuid        NOT NULL REFERENCES users ON DELETE CASCADE,
    type                       text        NOT NULL CHECK (type IN ('TECHNICAL', 'HR', 'BEHAVIOURAL', 'SYSTEM_DESIGN')),
    target_role                text        NOT NULL CHECK (length(target_role) BETWEEN 1 AND 80),
    seniority                  text        NOT NULL CHECK (seniority IN ('JUNIOR', 'MID', 'SENIOR', 'STAFF')),
    difficulty                 text        NOT NULL CHECK (difficulty IN ('STANDARD', 'CHALLENGING')),
    persona_key                text        NOT NULL CHECK (length(persona_key) BETWEEN 1 AND 40),
    planned_duration_seconds   int         NOT NULL CHECK (planned_duration_seconds IN (600, 1200, 1800, 2700)),
    status                     text        NOT NULL DEFAULT 'CREATED'
                               CHECK (status IN ('CREATED', 'IN_PROGRESS', 'COMPLETED', 'ABANDONED', 'FAILED')),
    -- Written when the live session starts (Phase 4): the provider that actually answers may be the fallback.
    prompt_version             text,
    llm_model                  text,
    question_plan              jsonb,
    effective_duration_seconds int,
    started_at                 timestamptz,
    ended_at                   timestamptz,
    last_heartbeat_at          timestamptz,
    active_seconds             int         NOT NULL DEFAULT 0 CHECK (active_seconds >= 0),
    created_at                 timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, user_id, type),                      -- target of the composite FK from evaluations (V4)
    CHECK ((status = 'CREATED') = (started_at IS NULL)),
    CHECK (status = 'CREATED' OR (prompt_version IS NOT NULL AND llm_model IS NOT NULL)),
    CHECK (ended_at IS NULL OR ended_at >= started_at),
    CHECK ((status IN ('COMPLETED', 'ABANDONED', 'FAILED')) = (ended_at IS NOT NULL))
);

CREATE INDEX interviews_user_created_idx ON interviews (user_id, created_at DESC, id) INCLUDE (active_seconds);
CREATE INDEX interviews_user_type_created_idx ON interviews (user_id, type, created_at DESC, id);
CREATE UNIQUE INDEX one_live_interview_per_user ON interviews (user_id) WHERE status = 'IN_PROGRESS';  -- FR-60
CREATE INDEX interviews_heartbeat_idx ON interviews (last_heartbeat_at) WHERE status = 'IN_PROGRESS';  -- reaper

CREATE TABLE interview_turns (                       -- immutable once written
    interview_id      uuid        NOT NULL REFERENCES interviews ON DELETE CASCADE,
    seq               int         NOT NULL CHECK (seq >= 0),
    speaker           text        NOT NULL CHECK (speaker IN ('INTERVIEWER', 'CANDIDATE')),
    text              text        NOT NULL,
    question_index    int,
    started_offset_ms int,
    duration_ms       int,
    word_timings      jsonb       CHECK (word_timings IS NULL OR jsonb_typeof(word_timings) = 'array'),
    created_at        timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (interview_id, seq)
);
