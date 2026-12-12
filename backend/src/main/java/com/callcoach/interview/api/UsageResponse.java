package com.callcoach.interview.api;

import java.time.Instant;
import java.time.LocalDate;

import com.callcoach.interview.domain.DailyUsage;

/**
 * FR-13: today's interview count against the user's daily limit.
 *
 * @param llmQuotaAvailable false if the AI quota that all users share has no room for another interview today
 */
public record UsageResponse(LocalDate day, long interviewsToday, int dailyInterviewLimit, Instant resetsAt,
                            boolean llmQuotaAvailable) {

    static UsageResponse of(DailyUsage usage, boolean llmQuotaAvailable) {
        return new UsageResponse(usage.day(), usage.interviewsToday(), usage.dailyInterviewLimit(), usage.resetsAt(),
                llmQuotaAvailable);
    }
}
