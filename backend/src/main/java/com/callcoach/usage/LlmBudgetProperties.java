package com.callcoach.usage;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.Min;

/** @param dailyRequests LLM requests per day for the whole app; keep it below the provider's free daily limit */
@Validated
@ConfigurationProperties("callcoach.llm-budget")
public record LlmBudgetProperties(@Min(1) int dailyRequests) {
}
