package com.callcoach.interview.api;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import com.callcoach.interview.domain.Interview;
import com.callcoach.interview.domain.InterviewStatus;
import com.callcoach.interview.domain.InterviewType;
import com.callcoach.interview.domain.Seniority;

import io.swagger.v3.oas.annotations.media.Schema;

/** One row of the history list (FR-50). {@code overallScore} is null without a finished report. */
public record InterviewSummaryResponse(
        UUID id,
        InterviewType type,
        String targetRole,
        Seniority seniority,
        int durationMinutes,
        String personaName,
        InterviewStatus status,
        Instant createdAt,
        @Schema(types = {"number", "null"}) BigDecimal overallScore) {

    static InterviewSummaryResponse of(Interview interview, String personaName, BigDecimal overallScore) {
        return new InterviewSummaryResponse(interview.getId(), interview.getType(), interview.getTargetRole(),
                interview.getSeniority(), interview.getPlannedDurationMinutes(), personaName, interview.getStatus(),
                interview.getCreatedAt(), overallScore);
    }
}
