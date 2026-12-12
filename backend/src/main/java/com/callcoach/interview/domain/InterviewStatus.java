package com.callcoach.interview.domain;

/** Lifecycle of an interview. Phase 3 only creates {@code CREATED}; the live session (Phase 4) moves it on. */
public enum InterviewStatus {
    CREATED,
    IN_PROGRESS,
    COMPLETED,
    ABANDONED,
    FAILED
}
