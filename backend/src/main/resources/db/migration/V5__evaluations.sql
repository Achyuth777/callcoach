-- Phase 7: evaluation reports (ARCHITECTURE §6, ADR 0008). A row is also the job of the evaluation worker: it is
-- inserted PENDING in the transaction that ends the interview.

CREATE TABLE evaluations (
    id               uuid         PRIMARY KEY DEFAULT uuidv7(),
    interview_id     uuid         NOT NULL UNIQUE,
    user_id          uuid         NOT NULL,          -- denormalised for progress queries, kept consistent by the FK
    interview_type   text         NOT NULL,
    status           text         NOT NULL DEFAULT 'PENDING'
                     CHECK (status IN ('PENDING', 'RUNNING', 'COMPLETED', 'NOT_ENOUGH_TO_EVALUATE', 'FAILED')),
    attempts         int          NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    next_attempt_at  timestamptz  NOT NULL DEFAULT now(),
    lease_expires_at timestamptz,                    -- RUNNING rows past their lease are claimed again
    error_code       text,                           -- last failure; never shown to the user
    rubric_version   text,
    prompt_version   text,
    llm_model        text,
    overall_score    numeric(2, 1) CHECK (overall_score BETWEEN 1 AND 5),
    summary          text,
    strengths        jsonb        CHECK (jsonb_typeof(strengths) = 'array'),
    improvements     jsonb        CHECK (jsonb_typeof(improvements) = 'array'),
    questions        jsonb        CHECK (jsonb_typeof(questions) = 'array'),
    created_at       timestamptz  NOT NULL DEFAULT now(),
    completed_at     timestamptz,
    FOREIGN KEY (interview_id, user_id, interview_type) REFERENCES interviews (id, user_id, type) ON DELETE CASCADE,
    CHECK ((status = 'RUNNING') = (lease_expires_at IS NOT NULL)),
    CHECK (status <> 'FAILED' OR error_code IS NOT NULL),
    CHECK (status <> 'COMPLETED' OR (overall_score IS NOT NULL AND summary IS NOT NULL AND strengths IS NOT NULL
           AND improvements IS NOT NULL AND questions IS NOT NULL AND rubric_version IS NOT NULL
           AND prompt_version IS NOT NULL AND llm_model IS NOT NULL AND completed_at IS NOT NULL))
);

CREATE INDEX evaluations_due_idx ON evaluations (next_attempt_at) WHERE status = 'PENDING';
CREATE INDEX evaluations_lease_idx ON evaluations (lease_expires_at) WHERE status = 'RUNNING';
CREATE INDEX evaluations_progress_idx ON evaluations (user_id, interview_type, completed_at DESC)
    INCLUDE (interview_id, overall_score, rubric_version) WHERE status = 'COMPLETED';

CREATE TABLE evaluation_criteria (
    evaluation_id uuid     NOT NULL REFERENCES evaluations ON DELETE CASCADE,
    criterion_key text     NOT NULL,
    score         smallint NOT NULL CHECK (score BETWEEN 1 AND 5),
    evidence      jsonb    NOT NULL CHECK (jsonb_typeof(evidence) = 'array'),   -- [{turnSeq, quote}], checked in code
    feedback      text     NOT NULL,
    PRIMARY KEY (evaluation_id, criterion_key)
);

CREATE INDEX evaluation_criteria_trend_idx ON evaluation_criteria (criterion_key, evaluation_id) INCLUDE (score);
