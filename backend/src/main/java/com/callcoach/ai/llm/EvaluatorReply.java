package com.callcoach.ai.llm;

/** @param model the model that actually answered (the fallback model if it was used) */
public record EvaluatorReply(String json, String model, EvaluatorUsage usage) {
}
