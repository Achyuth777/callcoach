package com.callcoach.ai.llm.gemini;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

/**
 * Gemini free tier (ADR 0002: {@code gemini-3.5-flash-lite}, falling back to {@code gemini-flash-lite-latest}).
 * The API key comes from the {@code GEMINI_API_KEY} environment variable (or the git-ignored backend/.env) and is
 * sent only in the {@code x-goog-api-key} header, never in a URL or a log line.
 *
 * @param evaluatorThinkingLevel how long the evaluator thinks before it answers (e.g. {@code high}); empty for the
 *                               model's default. The interviewer always uses the default, for speed.
 */
@Validated
@ConfigurationProperties("callcoach.llm.gemini")
public record GeminiProperties(
        String apiKey,
        @NotBlank String baseUrl,
        @NotBlank String primaryModel,
        String fallbackModel,
        @NotNull Duration firstTokenTimeout,
        @NotNull Duration streamTimeout,
        @NotNull Duration retryBackoff,
        @Min(1) int maxConcurrentCalls,
        String evaluatorThinkingLevel) {

    public boolean configured() {
        return apiKey != null && !apiKey.isBlank();
    }

    @Override
    public String toString() {
        return "GeminiProperties[apiKey=" + (configured() ? "<set>" : "<missing>") + ", primaryModel=" + primaryModel
                + ", fallbackModel=" + fallbackModel + "]";
    }
}
