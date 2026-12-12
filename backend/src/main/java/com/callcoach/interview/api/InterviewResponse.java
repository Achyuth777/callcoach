package com.callcoach.interview.api;

import java.time.Instant;
import java.util.UUID;

import com.callcoach.interview.domain.Difficulty;
import com.callcoach.interview.domain.Interview;
import com.callcoach.interview.domain.InterviewStatus;
import com.callcoach.interview.domain.InterviewType;
import com.callcoach.interview.domain.Seniority;

import io.swagger.v3.oas.annotations.media.Schema;

public record InterviewResponse(
        UUID id,
        InterviewType type,
        String targetRole,
        Seniority seniority,
        Difficulty difficulty,
        int durationMinutes,
        PersonaResponse persona,
        InterviewStatus status,
        Instant createdAt,
        @Schema(types = {"string", "null"}, format = "date-time") Instant startedAt,
        @Schema(types = {"string", "null"}, format = "date-time") Instant endedAt) {

    static InterviewResponse of(Interview interview, PersonaResponse persona) {
        return new InterviewResponse(interview.getId(), interview.getType(), interview.getTargetRole(),
                interview.getSeniority(), interview.getDifficulty(), interview.getPlannedDurationMinutes(), persona,
                interview.getStatus(), interview.getCreatedAt(), interview.getStartedAt(), interview.getEndedAt());
    }
}
