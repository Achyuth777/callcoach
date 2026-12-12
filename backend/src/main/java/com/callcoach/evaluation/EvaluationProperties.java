package com.callcoach.evaluation;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/**
 * @param minCandidateWords below this there is no score ("not enough to evaluate") and no LLM call
 * @param temperature       0 keeps repeated scores of the same transcript close together
 * @param requestTimeout    for one HTTP request to the LLM
 */
@Validated
@ConfigurationProperties("callcoach.evaluation")
public record EvaluationProperties(
        @Min(1) int minCandidateWords,
        @Min(1000) @Max(32000) int maxOutputTokens,
        @DecimalMin("0.0") @DecimalMax("2.0") double temperature,
        @NotNull Duration requestTimeout,
        @NotNull @Valid Worker worker) {

    /**
     * @param maxAttempts          automatic attempts before an evaluation is FAILED
     * @param retryBackoff         wait before the next attempt, times the number of attempts made
     * @param lease                how long a worker may take before another one takes over
     * @param manualRetriesPerHour per user, for the retry button
     */
    public record Worker(
            boolean enabled,
            @NotNull Duration pollInterval,
            @Min(1) int maxAttempts,
            @NotNull Duration retryBackoff,
            @NotNull Duration lease,
            @Min(1) int manualRetriesPerHour) {
    }
}
