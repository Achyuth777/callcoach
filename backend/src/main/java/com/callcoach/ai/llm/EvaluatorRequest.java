package com.callcoach.ai.llm;

/**
 * @param transcript one JSON object per line: {@code turn}, {@code speaker}, {@code text}
 * @param jsonSchema the shape the reply should have
 */
public record EvaluatorRequest(String systemPrompt, String transcript, String jsonSchema, int maxOutputTokens,
                               double temperature) {
}
