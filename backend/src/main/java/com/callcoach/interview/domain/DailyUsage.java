package com.callcoach.interview.domain;

import java.time.Instant;
import java.time.LocalDate;

/** Interviews created on the current quota day (FR-13). {@code day} is the Pacific date the quota counts. */
public record DailyUsage(LocalDate day, long interviewsToday, int dailyInterviewLimit, Instant resetsAt) {

    public boolean exhausted() {
        return interviewsToday >= dailyInterviewLimit;
    }
}
