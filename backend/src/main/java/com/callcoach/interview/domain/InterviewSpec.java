package com.callcoach.interview.domain;

import java.util.List;

/** What the candidate chose on the setup page (FR-10, FR-11). Already validated by the API layer. */
public record InterviewSpec(
        InterviewType type,
        String targetRole,
        Seniority seniority,
        Difficulty difficulty,
        int durationMinutes,
        String personaKey) {

    /** FR-10. Must match the CHECK on {@code interviews.planned_duration_seconds}. */
    public static final List<Integer> ALLOWED_DURATIONS_MINUTES = List.of(10, 20, 30, 45);

    public static final int TARGET_ROLE_MAX_LENGTH = 80;
}
