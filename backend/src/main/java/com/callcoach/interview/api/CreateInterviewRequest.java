package com.callcoach.interview.api;

import com.callcoach.common.web.NoControlCharacters;
import com.callcoach.interview.domain.Difficulty;
import com.callcoach.interview.domain.InterviewSpec;
import com.callcoach.interview.domain.InterviewType;
import com.callcoach.interview.domain.Seniority;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** FR-10 and FR-11. An unknown persona key is reported as a field error by the service. */
public record CreateInterviewRequest(
        @NotNull InterviewType type,
        @NotBlank @Size(max = InterviewSpec.TARGET_ROLE_MAX_LENGTH) @NoControlCharacters String targetRole,
        @NotNull Seniority seniority,
        @NotNull Difficulty difficulty,
        @NotNull @AllowedDuration Integer durationMinutes,
        @NotBlank @Size(max = 40) String personaKey) {

    InterviewSpec toSpec() {
        return new InterviewSpec(type, targetRole.strip(), seniority, difficulty, durationMinutes, personaKey);
    }
}
