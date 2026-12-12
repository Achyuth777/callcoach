package com.callcoach.ai.llm;

/**
 * The reply could not be produced after retries and the fallback.
 *
 * @param reason      short machine-readable cause for logs: {@code NOT_CONFIGURED}, {@code RATE_LIMITED},
 *                    {@link #DAILY_QUOTA},
 *                    {@code TIMEOUT}, {@code HTTP_4xx}, {@code HTTP_5xx}, {@code IO}, {@code INTERRUPTED_STREAM}
 * @param partialText text already streamed before the failure (empty if none)
 */
public record LlmFailure(String reason, int attempts, String partialText) {

    /** Every model's daily quota is used up: nothing helps before it resets. */
    public static final String DAILY_QUOTA = "DAILY_QUOTA";
}
