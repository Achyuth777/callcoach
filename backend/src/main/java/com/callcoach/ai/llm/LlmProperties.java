package com.callcoach.ai.llm;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;

/**
 * @param provider        {@code gemini} (default) or {@code fake} (canned replies for local UI work and tests,
 *                        never for real interviews)
 * @param maxOutputTokens cap per interviewer reply: spoken replies are short, and it protects the free quota
 */
@Validated
@ConfigurationProperties("callcoach.llm")
public record LlmProperties(
        @Pattern(regexp = "gemini|fake") String provider,
        @Min(50) @Max(2000) int maxOutputTokens,
        @DecimalMin("0.0") @DecimalMax("2.0") double temperature) {
}
