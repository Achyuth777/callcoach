package com.callcoach.ai.llm;

/**
 * How a completed reply went, for the usage ledger and per-stage timing logs.
 *
 * @param model            the model that actually answered (the fallback model if it was used)
 * @param attempts         HTTP attempts made, including retries and the fallback
 * @param firstTokenMillis time from the call to the first text
 */
public record LlmResult(String provider, String model, int attempts, long inputTokens, long outputTokens,
                        long firstTokenMillis, long totalMillis) {
}
