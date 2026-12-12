-- Phase 7: speech timing of spoken answers, as measured by the browser (ADR 0008). NULL for typed answers and
-- interviewer turns. duration_ms (V3) holds the time from the first to the last recognised words.

ALTER TABLE interview_turns
    ADD COLUMN start_delay_ms int CHECK (start_delay_ms >= 0),   -- mic open to first recognised words
    ADD COLUMN long_pauses    int CHECK (long_pauses >= 0);      -- NULL when the silence setting made them unmeasurable
